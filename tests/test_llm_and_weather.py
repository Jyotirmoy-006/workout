"""Tests for free-tier LLM adapter fallback/validation and Open-Meteo weather hook."""

import json
from types import SimpleNamespace
import httpx
import pytest

from backend.schemas import MuscleFlag, SessionFeedbackInput
from backend.services import llm_adapter, weather_service
from backend.services.seed_loader import get_seed_day_plan


@pytest.mark.anyio
async def test_llm_adapter_falls_back_when_keys_missing(monkeypatch):
    monkeypatch.setattr(
        llm_adapter,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="",
            groq_api_key="",
            llm_provider="auto",
            gemini_model="gemini-2.0-flash",
            groq_model="llama-3.1-8b-instant",
            llm_timeout_seconds=2.0,
        ),
    )
    plan = get_seed_day_plan(1)
    fb = SessionFeedbackInput(
        missed_exercises=[],
        post_muscle_flags=[MuscleFlag.hip_girdle],
        stamina_rpe=3,
        completion_ratio=0.9,
        bath_taken=True,
    )
    source, patch = await llm_adapter.refine_plan_with_free_llm(plan, fb, use_llm=True)
    assert source == "deterministic"
    assert patch is None


@pytest.mark.anyio
async def test_llm_adapter_accepts_valid_gemini_json_and_falls_back_on_error(monkeypatch):
    monkeypatch.setattr(
        llm_adapter,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="free-test-key",
            groq_api_key="",
            llm_provider="gemini",
            gemini_model="gemini-2.0-flash",
            groq_model="llama-3.1-8b-instant",
            llm_timeout_seconds=2.0,
        ),
    )
    plan = get_seed_day_plan(2)
    fb = SessionFeedbackInput(
        missed_exercises=[],
        post_muscle_flags=[MuscleFlag.hip_girdle],
        stamina_rpe=4,
        completion_ratio=0.8,
        bath_taken=True,
    )

    async def fake_gemini_ok(*_args, **_kwargs):
        return llm_adapter.LLMRefinementPatch(
            coaching_headline="Keep hips warm before lunch.",
            bath_recovery_note="12:30 PM protocol: finish decompression, take a warm bath at 1:05 PM, then enjoy lunch.",
            carried_forward_cue="Move slow.",
            warmup_note="Extra spinal waves.",
        )

    monkeypatch.setattr(llm_adapter, "_call_gemini", fake_gemini_ok)
    source, patch = await llm_adapter.refine_plan_with_free_llm(plan, fb, use_llm=True)
    assert source == "gemini_flash"
    assert patch is not None
    assert "1:05 PM" in patch.bath_recovery_note

    async def fake_gemini_rate_limited(*_args, **_kwargs):
        req = httpx.Request("POST", "https://example.com")
        resp = httpx.Response(429, request=req)
        raise httpx.HTTPStatusError("Rate limited", request=req, response=resp)

    monkeypatch.setattr(llm_adapter, "_call_gemini", fake_gemini_rate_limited)
    source2, patch2 = await llm_adapter.refine_plan_with_free_llm(plan, fb, use_llm=True)
    assert source2 == "deterministic"
    assert patch2 is None


@pytest.mark.anyio
async def test_llm_provider_gemini_mode_never_crosses_to_groq_and_handles_missing_key(monkeypatch):
    from backend.config import Settings

    s = Settings(
        llm_provider="GEMINI",
        gemini_api_key="",
        groq_api_key="groq-should-not-run",
        _env_file=None,
    )
    assert s.llm_provider == "gemini"
    assert s.gemini_model == "gemini-2.0-flash"
    assert s.cold_temp_threshold_c == 16.0

    monkeypatch.setattr(llm_adapter, "get_settings", lambda: s)
    plan = get_seed_day_plan(1)
    fb = SessionFeedbackInput(
        missed_exercises=[],
        post_muscle_flags=[MuscleFlag.hip_girdle],
        stamina_rpe=3,
        completion_ratio=0.9,
        bath_taken=True,
    )

    groq_called = False

    async def fail_if_groq_called(*_args, **_kwargs):
        nonlocal groq_called
        groq_called = True
        raise AssertionError("Groq should not be invoked when LLM_PROVIDER=gemini")

    monkeypatch.setattr(llm_adapter, "_call_groq", fail_if_groq_called)
    source, patch = await llm_adapter.refine_plan_with_free_llm(plan, fb, use_llm=True)
    assert source == "deterministic"
    assert patch is None
    assert groq_called is False


@pytest.mark.anyio
async def test_weather_hook_cold_trigger_and_offline_fallback(monkeypatch):
    class FakeResp:
        def __init__(self, temp_c: float):
            self._temp = temp_c

        def raise_for_status(self):
            return None

        def json(self):
            return {"current": {"temperature_2m": self._temp}}

    class FakeClient:
        def __init__(self, temp_c: float | None = None, fail: bool = False):
            self._temp = temp_c
            self._fail = fail

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, *_args, **_kwargs):
            if self._fail:
                raise httpx.ConnectTimeout("timeout")
            return FakeResp(self._temp)

    monkeypatch.setattr(weather_service.httpx, "AsyncClient", lambda **_kw: FakeClient(temp_c=9.5))
    cold = await weather_service.fetch_weather_snapshot(latitude=28.6, longitude=77.2)
    assert cold.source == "open_meteo"
    assert cold.cold_warmup_applied is True
    assert cold.temp_c == 9.5

    monkeypatch.setattr(weather_service.httpx, "AsyncClient", lambda **_kw: FakeClient(fail=True))
    offline = await weather_service.fetch_weather_snapshot(latitude=28.6, longitude=77.2)
    assert offline.source == "offline_default"
    assert offline.cold_warmup_applied is False
