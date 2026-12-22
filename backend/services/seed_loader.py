"""Loader and baseline builder for the 7-day no-equipment, no-running seed program."""

import json
from functools import lru_cache
from pathlib import Path

from backend.schemas import (
    DayPlan,
    ExerciseItem,
    GuidedStepCards,
    MainWorkoutBlock,
    PostWorkoutBlock,
    WarmupBlock,
)

SEED_PATH = Path(__file__).resolve().parent.parent / "data" / "seed_7day_plan.json"


def default_decompression_exercises() -> list[ExerciseItem]:
    """Mandatory full-body decompression block ending every 12:30 PM session."""
    return [
        ExerciseItem(
            exercise_id="decomp-childs-pose-reach",
            name="Child's Pose Reach",
            block="decompression",
            duration_sec=90,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup="Kneel on the mat with big toes touching and knees comfortably wide.",
                execution="Sink hips toward heels and walk fingertips forward to lengthen lats and lower back.",
                breathing_cue="Slow 4-second nasal inhales into the back ribs; 6-second soft exhales.",
                common_mistake="Forcing forehead down while hunching shoulders into the ears.",
            ),
        ),
        ExerciseItem(
            exercise_id="decomp-supine-spinal-twist",
            name="Supine Spinal Twist",
            block="decompression",
            duration_sec=120,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup="Lie on your back, draw right knee softly up, and open arms to a T.",
                execution="Guide knee gently across your body for 60s per side while keeping opposite shoulder heavy.",
                breathing_cue="Exhale slowly to let the lower back unwind without forcing the knee down.",
                common_mistake="Prying the opposite shoulder blade off the mat.",
            ),
        ),
        ExerciseItem(
            exercise_id="decomp-chest-calf-reset",
            name="Chest/Calf Reset",
            block="decompression",
            duration_sec=90,
            sets=1,
            target_region="calves",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup="Stand upright near a doorway or open mat edge with hands clasped loosely behind hips.",
                execution="Open collarbones gently while stepping one heel back into a calm calf lengthener (45s/side).",
                breathing_cue="Calm 4-second inhale across chest; long exhale to drop heart rate before bath.",
                common_mistake="Shrugging shoulders up or locking the back knee rigidly.",
            ),
        ),
    ]


@lru_cache
def load_raw_seed() -> dict:
    with SEED_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def get_seed_day_plan(
    day_number: int,
    schedule_window: str | None = None,
    floor_space_footprint: str | None = None,
) -> DayPlan:
    """Build a complete validated optional template DayPlan (1..7) when explicitly triggered by the user."""
    raw = load_raw_seed()
    days = raw["days"]
    normalized_day = ((day_number - 1) % len(days)) + 1
    entry = next(d for d in days if d["day_number"] == normalized_day)

    resolved_window = schedule_window or raw["constraints"]["schedule_window"]
    resolved_space = floor_space_footprint or raw["constraints"]["floor_space_footprint"]

    warmup_items = [
        ExerciseItem(**{**item, "floor_footprint": resolved_space})
        for item in entry["warmup_exercises"]
    ]
    main_items = [
        ExerciseItem(**{**item, "floor_footprint": resolved_space})
        for item in entry["main_exercises"]
    ]
    decomp_items = [
        ex.model_copy(update={"floor_footprint": resolved_space})
        for ex in default_decompression_exercises()
    ]

    warmup_sec = sum(item.duration_sec for item in warmup_items)
    main_sec = sum(item.duration_sec for item in main_items)
    decomp_sec = sum(item.duration_sec for item in decomp_items)

    total_sec = warmup_sec + main_sec + decomp_sec

    return DayPlan(
        day_number=normalized_day,
        title=entry["title"],
        focus=entry["focus"],
        schedule_window=resolved_window,
        floor_space_footprint=resolved_space,
        zero_equipment=True,
        zero_running_jumping=True,
        warmup_block=WarmupBlock(
            title="Winter Joint & Spine Primer",
            extended=False,
            extension_minutes=0,
            weather_cold_trigger=False,
            diff_badge=None,
            exercises=warmup_items,
            total_duration_sec=warmup_sec,
        ),
        main_workout=MainWorkoutBlock(
            title="Main Floor Strength & Posture",
            carried_forward_count=0,
            exercises=main_items,
            total_duration_sec=main_sec,
        ),
        post_workout_block=PostWorkoutBlock(
            title="Post-Workout Recovery & Decompression",
            mandatory=True,
            swapped_for_flags=[],
            diff_badge=None,
            targeted_relief_duration_sec=0,
            targeted_relief_exercises=[],
            decompression_exercises=decomp_items,
            total_duration_sec=decomp_sec,
            bath_recovery_note=(
                f"{resolved_window}: cool down for 4 minutes and follow with calm hydration/recovery."
            ),
        ),
        total_duration_sec=total_sec,
        total_duration_minutes=round(total_sec / 60.0, 1),
    )


def build_custom_baseline_plan(
    *,
    day_number: int = 1,
    target_duration_minutes: int,
    schedule_window: str,
    floor_space_footprint: str,
    goals: list[str],
) -> DayPlan:
    """Build a clean, zero-template custom DayPlan directly from user onboarding inputs."""
    goal_summary = ", ".join(goals) if goals else "Posture & Mobility"
    warmup_ex = ExerciseItem(
        exercise_id="custom-wu-spine-primer",
        name="Controlled Spinal & Joint Primer",
        block="warmup",
        duration_sec=240,
        reps=8,
        sets=1,
        impact="zero_impact",
        floor_footprint=floor_space_footprint,
        target_region="lower_back",
        pose_view_mode="side",
        steps=GuidedStepCards(
            setup=f"Center yourself inside your {floor_space_footprint} space.",
            execution="Move calmly through gentle thoracic & pelvic articulation.",
            breathing_cue="4-second nasal inhale; 5-second slow exhale.",
            common_mistake="Rushing range of motion before joints warm up.",
        ),
    )

    decomp_items = [
        ex.model_copy(update={"floor_footprint": floor_space_footprint})
        for ex in default_decompression_exercises()
    ]
    decomp_sec = sum(ex.duration_sec for ex in decomp_items)
    remaining_sec = max(300, min(2400, target_duration_minutes * 60) - warmup_ex.duration_sec - decomp_sec)
    per_main = max(180, min(600, remaining_sec // 2))

    main_items = [
        ExerciseItem(
            exercise_id="custom-main-posture-bridge",
            name="Paused Floor Glute & Pelvic Brace",
            block="main",
            duration_sec=per_main,
            reps=10,
            sets=3,
            impact="zero_impact",
            floor_footprint=floor_space_footprint,
            target_region="hip_girdle",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup=f"Lie supine inside {floor_space_footprint} with knees bent.",
                execution="Lift hips smoothly, hold 3 seconds at top, lower slowly.",
                breathing_cue="Exhale on lift; inhale on controlled descent.",
                common_mistake="Arching the lower back instead of engaging glutes.",
            ),
        ),
        ExerciseItem(
            exercise_id="custom-main-thoracic-reach",
            name="Tabletop Reach & Core Hold",
            block="main",
            duration_sec=per_main,
            reps=10,
            sets=3,
            impact="zero_impact",
            floor_footprint=floor_space_footprint,
            target_region="shoulders",
            pose_view_mode="front",
            steps=GuidedStepCards(
                setup="Come to hands and knees with steady core brace.",
                execution="Extend opposite arm and leg cleanly; pause 2 seconds.",
                breathing_cue="Exhale as limbs reach; inhale returning.",
                common_mistake="Shifting hips sideways.",
            ),
        ),
    ]

    main_sec = sum(ex.duration_sec for ex in main_items)
    total_sec = warmup_ex.duration_sec + main_sec + decomp_sec
    return DayPlan(
        day_number=day_number,
        title=f"Custom Baseline Session ({schedule_window})",
        focus=f"User-configured focus: {goal_summary}",
        schedule_window=schedule_window,
        floor_space_footprint=floor_space_footprint,
        zero_equipment=True,
        zero_running_jumping=True,
        warmup_block=WarmupBlock(
            title="Custom Joint & Spine Warm-Up",
            extended=False,
            extension_minutes=0,
            weather_cold_trigger=False,
            diff_badge=None,
            exercises=[warmup_ex],
            total_duration_sec=warmup_ex.duration_sec,
        ),
        main_workout=MainWorkoutBlock(
            title="Custom Main Block",
            carried_forward_count=0,
            exercises=main_items,
            total_duration_sec=main_sec,
        ),
        post_workout_block=PostWorkoutBlock(
            title="Post-Workout Recovery & Decompression",
            mandatory=True,
            swapped_for_flags=[],
            diff_badge=None,
            targeted_relief_duration_sec=0,
            targeted_relief_exercises=[],
            decompression_exercises=decomp_items,
            total_duration_sec=decomp_sec,
            bath_recovery_note=(
                f"{schedule_window}: finish decompression and follow your recovery routine."
            ),
        ),
        total_duration_sec=total_sec,
        total_duration_minutes=round(total_sec / 60.0, 1),
    )


def get_all_seed_days() -> list[DayPlan]:
    return [get_seed_day_plan(day) for day in range(1, 8)]
