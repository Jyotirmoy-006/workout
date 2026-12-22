"""Integration tests for FastAPI endpoints (/feedback, /sessions/{id}/feedback, /plans/next-day)."""


def test_health_and_seed_endpoints(client):
    root = client.get("/")
    assert root.status_code == 200
    assert "text/html" in root.headers["content-type"]
    assert "MattePosture" in root.text

    info = client.get("/api-info")
    assert info.status_code == 200
    assert info.json()["status"] == "ok"

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    all_days = client.get("/plans/seed")
    assert all_days.status_code == 200
    assert len(all_days.json()) == 7

    day_1 = client.get("/plans/seed/1")
    assert day_1.status_code == 200
    assert day_1.json()["day_number"] == 1
    assert day_1.json()["zero_running_jumping"] is True


def test_session_feedback_then_next_day_plan_mutation_flow(client):
    feedback_payload = {
        "missed_exercises": [
            {
                "exercise_id": "d1-bird-dog",
                "name": "Controlled Quadruped Bird-Dog",
                "reason": "too_stiff",
                "target_region": "lower_back",
                "original_duration_sec": 360,
                "original_reps": 10,
            }
        ],
        "post_muscle_flags": ["hip_girdle"],
        "stamina_rpe": 4,
        "completion_ratio": 0.72,
        "bath_taken": True,
        "ambient_temp_c": 11.5,
    }

    fb_res = client.post("/sessions/sess-day1-noon/feedback?day_number=1", json=feedback_payload)
    assert fb_res.status_code == 200
    fb_data = fb_res.json()
    assert fb_data["session_id"] == "sess-day1-noon"
    assert "Carried Forward" in fb_data["next_day_preview_badges"]
    assert "Post-Workout Swapped" in fb_data["next_day_preview_badges"]
    assert "Warm-Up Extended" in fb_data["next_day_preview_badges"]

    next_res = client.post(
        "/plans/next-day",
        json={"session_id": "sess-day1-noon", "use_llm": False},
    )
    assert next_res.status_code == 200
    plan_data = next_res.json()
    assert plan_data["target_day_number"] == 2
    assert plan_data["mutation_source"] == "deterministic"
    assert plan_data["mutated_plan"]["total_duration_minutes"] <= 40.0

    carried = [
        e
        for e in plan_data["mutated_plan"]["main_workout"]["exercises"]
        if e["diff_badge"] == "Carried Forward"
    ]
    assert len(carried) == 1
    assert carried[0]["scale_ratio"] == 0.7

    relief_names = [
        e["name"]
        for e in plan_data["mutated_plan"]["post_workout_block"]["targeted_relief_exercises"]
    ]
    assert relief_names == [
        "Kneeling Hip Flexor Hold",
        "Figure-Four Hip Unwind",
        "Slow Bridge Mobility",
    ]
    assert plan_data["mutated_plan"]["warmup_block"]["extended"] is True


def test_alias_routes_feedback_and_next_day_plan(client):
    fb_res = client.post(
        "/feedback",
        json={
            "session_id": "alias-sess-1",
            "day_number": 2,
            "missed_exercises": [],
            "post_muscle_flags": ["shoulders"],
            "stamina_rpe": 3,
            "completion_ratio": 1.0,
            "bath_taken": False,
        },
    )
    assert fb_res.status_code == 200

    next_res = client.post(
        "/next-day-plan",
        json={"session_id": "alias-sess-1", "use_llm": False},
    )
    assert next_res.status_code == 200
    data = next_res.json()
    assert data["target_day_number"] == 3
    assert data["diff_summary"]["post_workout_injected_regions"] == ["shoulders"]


def test_missing_session_and_empty_request_return_clear_404(client):
    res_missing = client.post("/plans/next-day", json={"session_id": "does-not-exist"})
    assert res_missing.status_code == 404
    assert "no inline feedback payload" in res_missing.json()["detail"].lower()

    res_empty = client.post("/plans/next-day", json={})
    assert res_empty.status_code == 404
    assert "no prior session feedback found" in res_empty.json()["detail"].lower()


def test_sessions_history_joins_sessions_feedback_and_mutated_plans(client):
    empty_hist = client.get("/sessions/history")
    assert empty_hist.status_code == 200
    assert empty_hist.json()["total_sessions"] == 0
    assert empty_hist.json()["total_mutated_plans"] == 0
    assert empty_hist.json()["items"] == []

    # Day 1 session with hip_girdle flag & bath taken
    client.post(
        "/sessions/sess-hist-1/feedback?day_number=1",
        json={
            "missed_exercises": [
                {
                    "exercise_id": "d1-bird-dog",
                    "name": "Controlled Quadruped Bird-Dog",
                    "reason": "too_stiff",
                    "original_duration_sec": 360,
                    "original_reps": 10,
                }
            ],
            "post_muscle_flags": ["hip_girdle"],
            "stamina_rpe": 4,
            "completion_ratio": 0.72,
            "bath_taken": True,
            "ambient_temp_c": 12.5,
        },
    )
    client.post("/plans/next-day", json={"session_id": "sess-hist-1", "use_llm": False})

    # Day 2 session with lower_back flag & bath skipped
    client.post(
        "/sessions/sess-hist-2/feedback?day_number=2",
        json={
            "missed_exercises": [],
            "post_muscle_flags": ["lower_back", "hip_girdle"],
            "stamina_rpe": 2,
            "completion_ratio": 1.0,
            "bath_taken": False,
        },
    )
    client.post("/plans/next-day", json={"session_id": "sess-hist-2", "use_llm": False})

    hist_res = client.get("/sessions/history?limit=7")
    assert hist_res.status_code == 200
    hist = hist_res.json()
    assert hist["total_sessions"] == 2
    assert hist["total_mutated_plans"] == 2
    assert hist["bath_taken_rate"] == 0.5
    assert hist["avg_stamina_rpe"] == 3.0
    assert hist["top_flagged_regions"][0] == {"region": "hip_girdle", "count": 2}
    assert len(hist["items"]) == 2
    by_id = {item["session_id"]: item for item in hist["items"]}
    assert by_id["sess-hist-1"]["mutated_plan_id"] is not None
    assert "Post-Workout Swapped" in by_id["sess-hist-1"]["active_diff_badges"]
    assert by_id["sess-hist-1"]["mutated_duration_minutes"] <= 40.0
