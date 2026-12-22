"""Loader and baseline builder for the 7-day no-equipment, no-running seed program."""

import json
from functools import lru_cache
from pathlib import Path

from backend.schemas import (
    BodySplit,
    DayPlan,
    ExerciseItem,
    FocusMode,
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


def infer_body_split(ex: ExerciseItem) -> BodySplit:
    """Classify an exercise into warmup, lower_body, upper_body, core, or cooldown."""
    if ex.body_split is not None:
        return ex.body_split
    if ex.block == "warmup":
        return "warmup"
    if ex.block in ("targeted_relief", "decompression"):
        return "cooldown"
    lowered = ex.name.lower()
    if ex.target_region in ("shoulders", "neck") or any(
        k in lowered for k in ("push-up", "angel", "ytw", "scapular", "row", "elbow press")
    ):
        return "upper_body"
    if any(
        k in lowered for k in ("plank", "dead bug", "bird-dog", "bear", "core", "inchworm")
    ) or ex.target_region == "lower_back":
        return "core"
    return "lower_body"


def _full_body_supplemental_moves(floor_space_footprint: str) -> dict[str, ExerciseItem]:
    """Zero-impact supplemental movements ensuring full-body balance (lower, upper, core)."""
    return {
        "lower_body": ExerciseItem(
            exercise_id="fb-lower-squat-hold",
            name="Tempo Bodyweight Squat & Glute Primer",
            block="main",
            duration_sec=180,
            reps=10,
            sets=2,
            impact="zero_impact",
            floor_footprint=floor_space_footprint,
            target_region="hip_girdle",
            body_split="lower_body",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup=f"Stand hip-width apart inside {floor_space_footprint}.",
                execution="Lower for 3 seconds, pause 2 seconds at comfortable depth, drive up smoothly.",
                breathing_cue="Inhale on descent; exhale steadily as you stand.",
                common_mistake="Letting knees cave inward or lifting heels.",
            ),
        ),
        "upper_body": ExerciseItem(
            exercise_id="fb-upper-tempo-pushup",
            name="Knee-Down Tempo Push-Up & Scapular Reach",
            block="main",
            duration_sec=180,
            reps=8,
            sets=2,
            impact="zero_impact",
            floor_footprint=floor_space_footprint,
            target_region="shoulders",
            body_split="upper_body",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup="Set knees down in a straight plank line with hands under shoulders.",
                execution="Lower chest for 3 seconds with elbows 45 degrees back, press up smoothly.",
                breathing_cue="Inhale lowering; exhale pressing the floor away.",
                common_mistake="Flaring elbows wide or sagging the hips.",
            ),
        ),
        "core": ExerciseItem(
            exercise_id="fb-core-dead-bug",
            name="Slow Tempo Dead Bug Core Brace",
            block="main",
            duration_sec=180,
            reps=10,
            sets=2,
            impact="zero_impact",
            floor_footprint=floor_space_footprint,
            target_region="lower_back",
            body_split="core",
            pose_view_mode="side",
            steps=GuidedStepCards(
                setup="Lie supine with shins parallel to ceiling and arms reaching straight up.",
                execution="Lower opposite heel and hand smoothly while keeping lumbar ribs anchored.",
                breathing_cue="Slow 4-second exhale as limbs extend; inhale back to center.",
                common_mistake="Arching the lower back off the mat.",
            ),
        ),
    }


def _stamp_split(items: list[ExerciseItem]) -> list[ExerciseItem]:
    return [ex.model_copy(update={"body_split": infer_body_split(ex)}) for ex in items]


def get_seed_day_plan(
    day_number: int,
    schedule_window: str | None = None,
    floor_space_footprint: str | None = None,
    focus_mode: FocusMode = "full_body",
    max_minutes: int | None = None,
) -> DayPlan:
    """Build a complete validated optional template DayPlan (1..7) when explicitly triggered by the user."""
    raw = load_raw_seed()
    days = raw["days"]
    normalized_day = ((day_number - 1) % len(days)) + 1
    entry = next(d for d in days if d["day_number"] == normalized_day)

    resolved_window = schedule_window or raw["constraints"]["schedule_window"]
    resolved_space = floor_space_footprint or raw["constraints"]["floor_space_footprint"]

    warmup_items = _stamp_split([
        ExerciseItem(**{**item, "floor_footprint": resolved_space})
        for item in entry["warmup_exercises"]
    ])
    main_items = _stamp_split([
        ExerciseItem(**{**item, "floor_footprint": resolved_space})
        for item in entry["main_exercises"]
    ])
    decomp_items = _stamp_split([
        ex.model_copy(update={"floor_footprint": resolved_space})
        for ex in default_decompression_exercises()
    ])

    if focus_mode == "full_body":
        present_splits = {ex.body_split for ex in main_items}
        supplements = _full_body_supplemental_moves(resolved_space)
        for split in ("lower_body", "upper_body", "core"):
            if split not in present_splits:
                main_items.append(supplements[split])

    warmup_sec = sum(item.duration_sec for item in warmup_items)
    decomp_sec = sum(item.duration_sec for item in decomp_items)
    cap_sec = min(40, max_minutes if max_minutes is not None else 40) * 60
    available_main_sec = max(360, cap_sec - warmup_sec - decomp_sec)

    main_sec = sum(item.duration_sec for item in main_items)
    if main_sec > available_main_sec and main_sec > 0:
        ratio = available_main_sec / main_sec
        main_items = [
            ex.model_copy(
                update={"duration_sec": max(60, int((ex.duration_sec * ratio) // 10) * 10)}
            )
            for ex in main_items
        ]
        while sum(e.duration_sec for e in main_items) > available_main_sec:
            longest = max(main_items, key=lambda e: e.duration_sec)
            if longest.duration_sec <= 60:
                break
            longest.duration_sec -= 15
        main_sec = sum(item.duration_sec for item in main_items)

    total_sec = warmup_sec + main_sec + decomp_sec

    return DayPlan(
        day_number=normalized_day,
        title=entry["title"],
        focus=entry["focus"],
        focus_mode=focus_mode,
        schedule_window=resolved_window,
        floor_space_footprint=resolved_space,
        zero_equipment=True,
        zero_running_jumping=True,
        warmup_block=WarmupBlock(
            title="Winter Joint & Full-Body Primer",
            extended=False,
            extension_minutes=0,
            weather_cold_trigger=False,
            diff_badge=None,
            exercises=warmup_items,
            total_duration_sec=warmup_sec,
        ),
        main_workout=MainWorkoutBlock(
            title="Full-Body Conditioning & Control" if focus_mode == "full_body" else "Main Floor Strength & Mobility",
            carried_forward_count=0,
            exercises=main_items,
            total_duration_sec=main_sec,
        ),
        post_workout_block=PostWorkoutBlock(
            title="Cooldown, Recovery & Decompression",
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
    focus_mode: FocusMode = "full_body",
) -> DayPlan:
    """Build a clean, zero-template custom DayPlan directly from user onboarding inputs."""
    goal_summary = ", ".join(goals) if goals else "Full-Body Conditioning"
    warmup_ex = ExerciseItem(
        exercise_id="custom-wu-joint-primer",
        name="Controlled Full-Body Joint Primer",
        block="warmup",
        duration_sec=180 if target_duration_minutes <= 25 else 240,
        reps=8,
        sets=1,
        impact="zero_impact",
        floor_footprint=floor_space_footprint,
        target_region="lower_back",
        body_split="warmup",
        pose_view_mode="side",
        steps=GuidedStepCards(
            setup=f"Center yourself inside your {floor_space_footprint} space.",
            execution="Move calmly through shoulder circles, hip hinges, and spinal articulation.",
            breathing_cue="4-second nasal inhale; 5-second slow exhale.",
            common_mistake="Rushing range of motion before joints warm up.",
        ),
    )

    decomp_items = _stamp_split([
        ex.model_copy(update={"floor_footprint": floor_space_footprint})
        for ex in default_decompression_exercises()
    ])
    decomp_sec = sum(ex.duration_sec for ex in decomp_items)
    cap_sec = max(600, min(2400, target_duration_minutes * 60))
    remaining_sec = max(270, cap_sec - warmup_ex.duration_sec - decomp_sec)

    if focus_mode == "full_body":
        per_main = max(90, min(480, (remaining_sec // 3 // 10) * 10))
        main_items = [
            ExerciseItem(
                exercise_id="custom-main-lower-squat-bridge",
                name="Tempo Squat & Glute Bridge Combo",
                block="main",
                duration_sec=per_main,
                reps=10,
                sets=3,
                impact="zero_impact",
                floor_footprint=floor_space_footprint,
                target_region="hip_girdle",
                body_split="lower_body",
                pose_view_mode="side",
                steps=GuidedStepCards(
                    setup=f"Stand or lie supine inside {floor_space_footprint}.",
                    execution="Perform controlled squats or glute bridges with a 2-second top pause.",
                    breathing_cue="Exhale on effort; inhale on controlled lowering.",
                    common_mistake="Rushing depth or flaring lower ribs.",
                ),
            ),
            ExerciseItem(
                exercise_id="custom-main-upper-push-reach",
                name="Knee-Down Tempo Push-Up & Floor Angel",
                block="main",
                duration_sec=per_main,
                reps=8,
                sets=3,
                impact="zero_impact",
                floor_footprint=floor_space_footprint,
                target_region="shoulders",
                body_split="upper_body",
                pose_view_mode="front",
                steps=GuidedStepCards(
                    setup="Place hands shoulder-width in knee plank inside mat perimeter.",
                    execution="Lower chest for 3 seconds, press smoothly without shrugging shoulders.",
                    breathing_cue="Inhale on descent; exhale pressing up.",
                    common_mistake="Elbows flaring out or head dropping forward.",
                ),
            ),
            ExerciseItem(
                exercise_id="custom-main-core-bird-dog",
                name="Controlled Bird-Dog Core Hold",
                block="main",
                duration_sec=per_main,
                reps=10,
                sets=3,
                impact="zero_impact",
                floor_footprint=floor_space_footprint,
                target_region="lower_back",
                body_split="core",
                pose_view_mode="side",
                steps=GuidedStepCards(
                    setup="Start in a square tabletop position with core lightly braced.",
                    execution="Extend opposite arm and leg cleanly; hold 2 seconds without hip shift.",
                    breathing_cue="Exhale as limbs reach; inhale returning.",
                    common_mistake="Twisting the pelvis toward the ceiling.",
                ),
            ),
        ]
    else:
        per_main = max(120, min(600, (remaining_sec // 2 // 10) * 10))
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
                body_split="lower_body",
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
                body_split="core",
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
        title=f"Full-Body Baseline ({schedule_window})" if focus_mode == "full_body" else f"Custom Baseline ({schedule_window})",
        focus=f"User-configured focus ({focus_mode}): {goal_summary}",
        focus_mode=focus_mode,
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
            title="Full-Body Main Block" if focus_mode == "full_body" else "Custom Main Block",
            carried_forward_count=0,
            exercises=main_items,
            total_duration_sec=main_sec,
        ),
        post_workout_block=PostWorkoutBlock(
            title="Cooldown, Recovery & Decompression",
            mandatory=True,
            swapped_for_flags=[],
            diff_badge=None,
            targeted_relief_duration_sec=0,
            targeted_relief_exercises=[],
            decompression_exercises=decomp_items,
            total_duration_sec=decomp_sec,
            bath_recovery_note=(
                f"{schedule_window}: finish cooldown decompression and follow your recovery routine."
            ),
        ),
        total_duration_sec=total_sec,
        total_duration_minutes=round(total_sec / 60.0, 1),
    )


def get_all_seed_days() -> list[DayPlan]:
    return [get_seed_day_plan(day) for day in range(1, 8)]
