"""Tests for full_body focus mode balancing (lower, upper, core, cooldown) and UI framing."""

from backend.schemas import (
    MissedExerciseInput,
    MissReason,
    MuscleFlag,
    SessionFeedbackInput,
    WeatherSnapshot,
)
from backend.services.mutation_engine import mutate_next_day_plan
from backend.services.seed_loader import build_custom_baseline_plan, get_seed_day_plan


def test_seed_days_in_full_body_mode_balance_lower_upper_core_and_cooldown():
    for day in range(1, 8):
        plan = get_seed_day_plan(day, focus_mode="full_body", max_minutes=35)
        assert plan.focus_mode == "full_body"
        assert plan.zero_running_jumping is True
        assert plan.total_duration_minutes <= 35.0
        splits = {ex.body_split for ex in plan.main_workout.exercises}
        assert {"lower_body", "upper_body", "core"}.issubset(splits)
        assert len(plan.warmup_block.exercises) >= 1
        assert len(plan.post_workout_block.decompression_exercises) == 3
        assert all(
            ex.body_split == "cooldown"
            for ex in plan.post_workout_block.decompression_exercises
        )


def test_custom_baseline_full_body_balances_splits_within_user_cap():
    plan = build_custom_baseline_plan(
        day_number=1,
        target_duration_minutes=25,
        schedule_window="6:30 PM Evening",
        floor_space_footprint="1.8m x 1.2m",
        goals=["Full-Body Conditioning"],
        focus_mode="full_body",
    )
    assert plan.focus_mode == "full_body"
    assert plan.total_duration_minutes <= 25.0
    splits = [ex.body_split for ex in plan.main_workout.exercises]
    assert splits == ["lower_body", "upper_body", "core"]
    assert plan.post_workout_block.mandatory is True


def test_full_body_conditioning_goal_sets_full_body_and_preserves_mutations(client):
    setup_res = client.post(
        "/profile/setup",
        json={
            "target_duration_minutes": 35,
            "days_per_week": 4,
            "preferred_time_window": "12:30 PM Midday",
            "goals": ["Full-Body Conditioning"],
            "floor_space_footprint": "2.0m x 1.5m",
            "equipment": "None",
            "cold_temp_threshold_c": 16.0,
            "llm_provider": "none",
            "focus_mode": "posture",
            "use_seed_template": False,
        },
    )
    assert setup_res.status_code == 200
    profile = setup_res.json()["profile"]
    assert profile["focus_mode"] == "full_body"
    assert profile["active_plan"]["focus_mode"] == "full_body"

    fb = SessionFeedbackInput(
        missed_exercises=[
            MissedExerciseInput(
                exercise_id="d1-bird-dog",
                name="Controlled Quadruped Bird-Dog",
                reason=MissReason.too_stiff,
                original_duration_sec=360,
                original_reps=10,
            )
        ],
        post_muscle_flags=[MuscleFlag.hip_girdle],
        stamina_rpe=4,
        completion_ratio=0.75,
        bath_taken=True,
    )
    _, mutated, _, _ = mutate_next_day_plan(
        3,
        fb,
        WeatherSnapshot(temp_c=13.0, cold_warmup_applied=True, source="feedback_override"),
        max_minutes=35,
        focus_mode="full_body",
    )
    assert mutated.total_duration_minutes <= 35.0
    assert mutated.main_workout.carried_forward_count == 1
    splits = {ex.body_split for ex in mutated.main_workout.exercises}
    assert {"lower_body", "upper_body", "core"}.issubset(splits)
    assert [
        e.name for e in mutated.post_workout_block.targeted_relief_exercises
    ] == [
        "Kneeling Hip Flexor Hold",
        "Figure-Four Hip Unwind",
        "Slow Bridge Mobility",
    ]


def test_web_ui_uses_full_body_headline_and_studio_palette(client):
    html = client.get("/").text
    assert "Configure Your Full-Body Routine" in html
    assert "Full-Body Conditioning" in html
    assert "#F4EFE8" in html
    assert "#0B0F12" not in html
