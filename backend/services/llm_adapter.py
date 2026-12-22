"""Free-tier LLM adapter (Gemini Flash / Groq) with strict Pydantic validation and deterministic fallback."""

import json
from typing import Literal
import httpx
from pydantic import ValidationError

from backend.config import get_settings
from backend.schemas import DayPlan, LLMRefinementPatch, SessionFeedbackInput

GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"


def _build_prompt(mutated_plan: DayPlan, feedback: SessionFeedbackInput) -> str:
    flags = [f.value for f in feedback.post_muscle_flags]
    missed = [f"{m.name} ({m.reason.value})" for m in feedback.missed_exercises]
    return (
        "You are a conservative indoor posture & mobility coach for a tight 2m x 1.5m space, "
        "zero equipment, zero running/jumping, and a 12:30 PM pre-bath/lunch schedule.\n"
        f"Return STRICT JSON matching keys: coaching_headline, bath_recovery_note, "
        f"carried_forward_cue, warmup_note.\n"
        f"Context: day={mutated_plan.day_number}, total_minutes={mutated_plan.total_duration_minutes}, "
        f"stamina_rpe={feedback.stamina_rpe}/5, completion_ratio={feedback.completion_ratio}, "
        f"bath_taken={feedback.bath_taken}, muscle_flags={flags}, missed={missed}.\n"
        "Constraints: No running/jumping cues, calm tone, keep bath_recovery_note <= 300 chars."
    )


def _extract_json_object(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        cleaned = "\n".join(line for line in lines if not line.strip().startswith("```"))
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("No JSON object found in LLM output")
    return json.loads(cleaned[start : end + 1])


async def _call_gemini(prompt: str, api_key: str, model: str, timeout: float) -> LLMRefinementPatch:
    url = GEMINI_ENDPOINT.format(model=model)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(url, params={"key": api_key}, json=payload)
        resp.raise_for_status()
        data = resp.json()
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return LLMRefinementPatch.model_validate(_extract_json_object(text))


async def _call_groq(prompt: str, api_key: str, model: str, timeout: float) -> LLMRefinementPatch:
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": "Respond with valid JSON only."},
            {"role": "user", "content": prompt},
        ],
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(GROQ_ENDPOINT, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    text = data["choices"][0]["message"]["content"]
    return LLMRefinementPatch.model_validate(_extract_json_object(text))


async def refine_plan_with_free_llm(
    mutated_plan: DayPlan,
    feedback: SessionFeedbackInput,
    use_llm: bool = True,
) -> tuple[Literal["deterministic", "gemini_flash", "groq"], LLMRefinementPatch | None]:
    """Optionally enrich coaching & bath cues using Gemini Flash or Groq free tier.

    Supports LLM_PROVIDER in {auto, gemini, groq, none}. Always returns
    ('deterministic', None) when keys are missing, rate-limited, offline,
    or if the model response fails strict Pydantic validation.
    """
    settings = get_settings()
    provider_mode = (settings.llm_provider or "auto").strip().lower()
    if provider_mode == "gemini_flash":
        provider_mode = "gemini"

    if not use_llm or provider_mode == "none":
        return "deterministic", None

    prompt = _build_prompt(mutated_plan, feedback)
    providers: list[str] = []
    if provider_mode == "auto":
        if settings.gemini_api_key:
            providers.append("gemini")
        if settings.groq_api_key:
            providers.append("groq")
    elif provider_mode == "gemini" and settings.gemini_api_key:
        providers.append("gemini")
    elif provider_mode == "groq" and settings.groq_api_key:
        providers.append("groq")

    for provider in providers:
        try:
            if provider == "gemini":
                patch = await _call_gemini(
                    prompt,
                    settings.gemini_api_key.strip(),
                    settings.gemini_model.strip() or "gemini-2.0-flash",
                    settings.llm_timeout_seconds,
                )
                return "gemini_flash", patch
            if provider == "groq":
                patch = await _call_groq(
                    prompt,
                    settings.groq_api_key.strip(),
                    settings.groq_model.strip() or "llama-3.1-8b-instant",
                    settings.llm_timeout_seconds,
                )
                return "groq", patch
        except (httpx.HTTPError, KeyError, IndexError, ValueError, ValidationError):
            continue

    return "deterministic", None
