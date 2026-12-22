"""Unit tests for the deterministic feedback-to-next-day mutation engine."""

from backend.schemas import (
    MissedExerciseInput,
    MissReason,
    MuscleFlag,
    SessionFeedbackInput,
    WeatherSnapshot,
)
from backend.services.mutation_engine import BANNED_IMPACT_TERMS, mutate_next_day_plan
from backend.services.seed_loader import get_all_seed_days


def test_seed_7_days_meet_zero_equipment_no_running_and_duration_constraints():
    days = get_all_seed_days()
    assert len(days) == 7
    for day in days:
        assert day.zero_equipment is True
        assert day.zero_running_jumping is True
        assert day.floor_space_footprint == "2.0m x 1.5m"
        assert "12:30 PM" in day.schedule_window
        assert 20.0 <= day.total_duration_minutes <= 40.0
        all_exercises = (
            day.warmup_block.exercises
            + day.main_workout.exercises
            + day.post_workout_block.decompression_exercises
        )
        for ex in all_exercises:
            lowered = ex.name.lower()
            assert not any(term in lowered.split() for term in BANNED_IMPACT_TERMS)


def test_missed_exercise_carry_forward_caps_at_two_and_scales_70_to_80_percent():
    feedback = SessionFeedbackInput(
        missed_exercises=[
            MissedExerciseInput(
                exercise_id="d1-glute-bridge",
                name="Paused Floor Glute Bridge",
                reason=MissReason.too_stiff,
                target_region="hip_girdle",
                original_duration_sec=300,
                original_reps=12,
            ),
            MissedExerciseInput(
                exercise_id="d1-wall-angel",
                name="Floor Angel Thoracic Reach",
                reason=MissReason.time_ran_out,
                target_region="shoulders",
                original_duration_sec=300,
                original_reps=10,
            ),
            MissedExerciseInput(
                exercise_id="d1-box-squat",
                name="Tempo Bodyweight Squat Hold",
                reason=MissReason.space_issue,
                target_region="hip_girdle",
                original_duration_sec=300,
                original_reps=10,
            ),
        ],
        post_muscle_flags=[],
        stamina_rpe=3,
        completion_ratio=0.5,
        bath_taken=True,
    )
    weather = WeatherSnapshot(temp_c=14.0, cold_warmup_applied=True, source="feedback_override")

    _, mutated, badges, summary = mutate_next_day_plan(2, feedback, weather)

    carried = [ex for ex in mutated.main_workout.exercises if ex.diff_badge == "Carried Forward"]
    assert len(carried) == 2
    assert mutated.main_workout.carried_forward_count == 2
    assert len(summary.dropped_overflow_moves) == 1
    assert summary.dropped_overflow_moves[0] == "Tempo Bodyweight Squat Hold"

    for ex in carried:
        assert ex.scale_ratio is not None
        assert 0.70 <= ex.scale_ratio <= 0.80
        assert ex.scaled_from_duration_sec == 300
        assert 210 <= ex.duration_sec <= 240

    badge_map = {b.label: b for b in badges}
    assert badge_map["Carried Forward"].active is True
    assert badge_map["Warm-Up Extended"].active is True
    assert mutated.total_duration_minutes <= 40.0


def test_hip_girdle_post_workout_mutation_injects_targeted_relief_before_decompression():
    feedback = SessionFeedbackInput(
        missed_exercises=[],
        post_muscle_flags=[MuscleFlag.hip_girdle],
        stamina_rpe=4,
        completion_ratio=0.85,
        bath_taken=False,
    )
    weather = WeatherSnapshot(temp_c=12.0, cold_warmup_applied=True, source="feedback_override")

    _, mutated, badges, summary = mutate_next_day_plan(3, feedback, weather)

    post = mutated.post_workout_block
    assert post.mandatory is True
    assert post.diff_badge == "Post-Workout Swapped"
    assert MuscleFlag.hip_girdle in post.swapped_for_flags
    assert 300 <= post.targeted_relief_duration_sec <= 420

    relief_names = [ex.name for ex in post.targeted_relief_exercises]
    assert relief_names == [
        "Kneeling Hip Flexor Hold",
        "Figure-Four Hip Unwind",
        "Slow Bridge Mobility",
    ]
    assert all(ex.diff_badge == "Post-Workout Swapped" for ex in post.targeted_relief_exercises)

    decomp_names = [ex.name for ex in post.decompression_exercises]
    assert decomp_names == [
        "Child's Pose Reach",
        "Supine Spinal Twist",
        "Chest/Calf Reset",
    ]
    assert "12:30 PM" in post.bath_recovery_note
    assert "bath" in post.bath_recovery_note.lower()

    badge_map = {b.label: b for b in badges}
    assert badge_map["Post-Workout Swapped"].active is True
    assert summary.targeted_relief_minutes == 6.0
    assert mutated.total_duration_minutes <= 40.0


def test_multi_region_flags_and_heavy_carry_forward_still_enforce_40_min_ceiling():
    feedback = SessionFeedbackInput(
        missed_exercises=[
            MissedExerciseInput(
                exercise_id="m1",
                name="Paused Floor Glute Bridge",
                reason=MissReason.form_fatigue,
                original_duration_sec=360,
            ),
            MissedExerciseInput(
                exercise_id="m2",
                name="Static Split-Stance Hinge",
                reason=MissReason.space_issue,
                original_duration_sec=360,
            ),
        ],
        post_muscle_flags=[
            MuscleFlag.hip_girdle,
            MuscleFlag.lower_back,
            MuscleFlag.shoulders,
        ],
        stamina_rpe=5,
        completion_ratio=0.4,
        bath_taken=True,
    )
    weather = WeatherSnapshot(temp_c=8.0, cold_warmup_applied=True, source="feedback_override")

    _, mutated, badges, _ = mutate_next_day_plan(4, feedback, weather)

    assert mutated.total_duration_sec <= 2400
    assert mutated.total_duration_minutes <= 40.0
    assert 300 <= mutated.post_workout_block.targeted_relief_duration_sec <= 420
    assert any(
        ex.name.endswith("(Tight-Space Iso)") for ex in mutated.main_workout.exercises
    )
    assert all(b.active for b in badges)
