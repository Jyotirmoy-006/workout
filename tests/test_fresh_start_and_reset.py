"""Tests for fresh-start zero-defaults state, explicit onboarding/template, idempotency, and reset."""

from backend.config import Settings


def test_config_has_no_hardcoded_city_coordinates():
    s = Settings(_env_file=None)
    assert s.default_latitude is None
    assert s.default_longitude is None


def test_fresh_start_profile_and_history_are_empty(client):
    prof = client.get("/profile")
    assert prof.status_code == 200
    assert prof.json() == {"configured": False, "profile": None}

    hist = client.get("/sessions/history")
    assert hist.status_code == 200
    assert hist.json()["total_sessions"] == 0
    assert hist.json()["items"] == []


def test_custom_onboarding_without_seed_template_then_optional_template_and_reset(client):
    setup_res = client.post(
        "/profile/setup",
        json={
            "target_duration_minutes": 35,
            "days_per_week": 5,
            "preferred_time_window": "7:15 AM Morning Mobility",
            "goals": ["Posture Alignment", "Hip Mobility"],
            "floor_space_footprint": "1.8m x 1.2m",
            "equipment": "Mat only",
            "cold_temp_threshold_c": 18.0,
            "llm_provider": "none",
            "use_seed_template": False,
        },
    )
    assert setup_res.status_code == 200
    data = setup_res.json()
    assert data["configured"] is True
    profile = data["profile"]
    assert profile["template_applied"] is False
    assert profile["preferred_time_window"] == "7:15 AM Morning Mobility"
    assert profile["floor_space_footprint"] == "1.8m x 1.2m"
    assert profile["active_plan"]["schedule_window"] == "7:15 AM Morning Mobility"
    assert profile["active_plan"]["total_duration_minutes"] <= 35.0

    # User explicitly triggers optional 7-day template
    tpl_res = client.post("/plans/template/apply", json={"day_number": 2})
    assert tpl_res.status_code == 200
    tpl_plan = tpl_res.json()
    assert tpl_plan["day_number"] == 2
    assert tpl_plan["schedule_window"] == "7:15 AM Morning Mobility"
    assert tpl_plan["floor_space_footprint"] == "1.8m x 1.2m"

    # Submit idempotent feedback twice (same Idempotency-Key)
    fb_payload = {
        "missed_exercises": [],
        "post_muscle_flags": ["hip_girdle"],
        "stamina_rpe": 3,
        "completion_ratio": 0.9,
        "bath_taken": False,
        "idempotency_key": "idem-key-001",
    }
    r1 = client.post("/sessions/sess-fresh-1/feedback?day_number=2", json=fb_payload)
    r2 = client.post("/sessions/sess-fresh-1/feedback?day_number=2", json=fb_payload)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["feedback_id"] == r2.json()["feedback_id"]

    # Mutate next day using profile window & threshold
    nxt = client.post("/plans/next-day", json={"session_id": "sess-fresh-1", "use_llm": False})
    assert nxt.status_code == 200
    assert nxt.json()["mutated_plan"]["schedule_window"] == "7:15 AM Morning Mobility"
    assert nxt.json()["mutated_plan"]["total_duration_minutes"] <= 35.0

    # Reset workspace cleanly
    reset_res = client.post("/reset")
    assert reset_res.status_code == 200
    reset_data = reset_res.json()
    assert reset_data["reset"] is True
    assert reset_data["configured"] is False
    assert reset_data["cleared_records"]["user_profiles"] == 1
    assert reset_data["cleared_records"]["session_feedback"] == 1

    assert client.get("/profile").json() == {"configured": False, "profile": None}
    assert client.get("/sessions/history").json()["total_sessions"] == 0
