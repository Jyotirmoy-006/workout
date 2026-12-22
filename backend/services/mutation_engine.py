"""Deterministic feedback-to-next-day mutation engine."""

from copy import deepcopy
from typing import Iterable

from backend.config import get_settings
from backend.schemas import (
    DayPlan,
    DiffBadgeInfo,
    DiffSummary,
    ExerciseItem,
    FocusMode,
    GuidedStepCards,
    MainWorkoutBlock,
    MissedExerciseInput,
    MissReason,
    MuscleFlag,
    PostWorkoutBlock,
    SessionFeedbackInput,
    WarmupBlock,
    WeatherSnapshot,
)
from backend.services.seed_loader import (
    default_decompression_exercises,
    get_seed_day_plan,
    infer_body_split,
)

BANNED_IMPACT_TERMS = ("run", "running", "jog", "jump", "jumping", "burpee", "plyo", "hop")

TARGETED_RELIEF_LIBRARY: dict[MuscleFlag, list[ExerciseItem]] = {
    MuscleFlag.hip_girdle: [
        ExerciseItem(
            exercise_id="relief-hip-flexor-hold",
            name="Kneeling Hip Flexor Hold",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="hip_girdle",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for hip_girdle stiffness flag.",
            steps=GuidedStepCards(
                setup="Half-kneel on your mat with back knee padded and front shin vertical.",
                execution="Tuck tailbone gently under and glide hips forward 3-5 cm; hold 60s per side.",
                breathing_cue="Long 5-second exhales to signal hip flexors to release.",
                common_mistake="Arching the lower back instead of keeping ribs stacked over pelvis.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-figure-four-unwind",
            name="Figure-Four Hip Unwind",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="hip_girdle",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for hip_girdle lateral rotators.",
            steps=GuidedStepCards(
                setup="Lie on back, cross right ankle above left knee, hands behind left thigh.",
                execution="Draw knee gently toward chest until deep glute feels a calm 5/10 stretch; 60s/side.",
                breathing_cue="Inhale into lower belly; soften hips deeper on each slow exhale.",
                common_mistake="Pulling neck off the floor or letting tailbone curl painfully.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-slow-bridge-mobility",
            name="Slow Bridge Mobility",
            block="targeted_relief",
            duration_sec=120,
            reps=8,
            sets=1,
            target_region="hip_girdle",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected to restore hip extension & pelvic balance.",
            steps=GuidedStepCards(
                setup="Lie supine with feet hip-width apart and palms resting upward.",
                execution="Peel spine slowly off the mat vertebra by vertebra for 4 seconds, pause, peel down.",
                breathing_cue="Exhale while rolling hips upward; inhale smoothly rolling down.",
                common_mistake="Snapping hips upward quickly without spinal articulation.",
            ),
        ),
    ],
    MuscleFlag.lower_back: [
        ExerciseItem(
            exercise_id="relief-knees-to-chest",
            name="Knees-to-Chest Lumbar Rock",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for lower_back decompression.",
            steps=GuidedStepCards(
                setup="Lie on your back and hug both shins lightly below the knees.",
                execution="Rock gently side to side and in tiny circles to massage lumbar fascia.",
                breathing_cue="Slow nasal breathing into the lower back against the mat.",
                common_mistake="Pulling knees aggressively into chest and lifting shoulders.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-pelvic-tilt-release",
            name="Supine Pelvic Tilt & Breath Release",
            block="targeted_relief",
            duration_sec=120,
            reps=10,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for lower_back guarding relief.",
            steps=GuidedStepCards(
                setup="Lie supine with knees bent and feet flat on mat.",
                execution="Gently flatten lower back to mat for 3 seconds then release to neutral.",
                breathing_cue="Exhale as lumbar settles; inhale to soften pelvic floor.",
                common_mistake="Bracing abs at maximum tension instead of gentle mobility.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-sphinx-extension",
            name="Gentle Sphinx Extension",
            block="targeted_relief",
            duration_sec=90,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected to counter seated lumbar flexion.",
            steps=GuidedStepCards(
                setup="Lie prone with elbows stacked slightly ahead of shoulders.",
                execution="Lift chest softly without pinching the low back; hold calmly.",
                breathing_cue="Inhale across chest; exhale to relax glutes completely.",
                common_mistake="Forcing chest high when lower back feels compressed.",
            ),
        ),
    ],
    MuscleFlag.shoulders: [
        ExerciseItem(
            exercise_id="relief-floor-pec-opener",
            name="Floor Pec & Collarbone Opener",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="shoulders",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for rounded shoulders flag.",
            steps=GuidedStepCards(
                setup="Lie prone with one arm extended at 90 degrees and palm down.",
                execution="Roll chest gently away from the extended arm until front shoulder opens; 60s/side.",
                breathing_cue="Deep inhales into upper chest; slow exhale to relax arm.",
                common_mistake="Pinching the neck or forcing full roll-over.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-thread-needle-hold",
            name="Thread-the-Needle Thoracic Hold",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="shoulders",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for posterior shoulder & mid-back release.",
            steps=GuidedStepCards(
                setup="Start in tabletop centered on the mat.",
                execution="Thread arm underneath and rest outer shoulder lightly for 60s per side.",
                breathing_cue="Breathe slowly into the space between shoulder blades.",
                common_mistake="Dropping hips sideways off center.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-scapular-slide-reset",
            name="Supine Scapular Slide Reset",
            block="targeted_relief",
            duration_sec=90,
            reps=8,
            sets=1,
            target_region="shoulders",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for scapular upward-rotation relief.",
            steps=GuidedStepCards(
                setup="Lie supine with knees bent and backs of arms resting on mat.",
                execution="Glide arms smoothly overhead in a snow-angel arc while keeping ribs heavy.",
                breathing_cue="Exhale on upward slide; inhale returning.",
                common_mistake="Shrugging shoulders toward ears.",
            ),
        ),
    ],
    MuscleFlag.calves: [
        ExerciseItem(
            exercise_id="relief-soleus-pulse",
            name="Bent-Knee Soleus Pulse Stretch",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="calves",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for winter calf & Achilles tightness.",
            steps=GuidedStepCards(
                setup="Half-kneel on your mat with front heel pinned down.",
                execution="Lean chest slightly over front thigh to stretch lower calf/Achilles; 60s/side.",
                breathing_cue="Calm 4-second nasal breaths while keeping heel anchored.",
                common_mistake="Bouncing or letting heel float off the mat.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-mat-calf-lengthener",
            name="Straight-Leg Mat Calf Lengthener",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="calves",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for gastrocnemius release.",
            steps=GuidedStepCards(
                setup="Take a short split stance with hands resting on wall or hips.",
                execution="Press back heel gently into mat with straight back knee; 60s/side.",
                breathing_cue="Exhale softly as back heel settles deeper.",
                common_mistake="Turning the back foot outward.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-ankle-circles",
            name="Seated Ankle Dorsiflexion Circles",
            block="targeted_relief",
            duration_sec=90,
            reps=10,
            sets=1,
            target_region="calves",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected to restore ankle circulation before bath.",
            steps=GuidedStepCards(
                setup="Sit upright with legs stretched along the mat.",
                execution="Draw slow maximum-circumference circles with both ankles.",
                breathing_cue="Relaxed steady nasal breathing.",
                common_mistake="Rotating the entire hip instead of the ankle.",
            ),
        ),
    ],
    MuscleFlag.neck: [
        ExerciseItem(
            exercise_id="relief-upper-trap-tilt",
            name="Upper Trap Gentle Tilt Hold",
            block="targeted_relief",
            duration_sec=120,
            sets=1,
            target_region="neck",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for neck & upper trap tension.",
            steps=GuidedStepCards(
                setup="Sit tall cross-legged with fingertips anchored lightly to the mat beside hips.",
                execution="Tilt ear gently toward opposite shoulder for 60s per side without pulling head.",
                breathing_cue="Exhale slowly to drop the weighted shoulder down.",
                common_mistake="Yanking the head sideways with your hand.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-suboccipital-tuck",
            name="Chin-Tuck Suboccipital Release",
            block="targeted_relief",
            duration_sec=120,
            reps=10,
            sets=1,
            target_region="neck",
            pose_view_mode="side",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected to decompress base of skull.",
            steps=GuidedStepCards(
                setup="Lie flat on your back without a pillow, knees bent.",
                execution="Gently nod chin 1 cm toward throat to lengthen back of neck; hold 5 seconds.",
                breathing_cue="Inhale softly; exhale to soften jaw and tongue.",
                common_mistake="Pressing back of head aggressively into floor.",
            ),
        ),
        ExerciseItem(
            exercise_id="relief-levator-diagonal",
            name="Levator Scapulae Diagonal Stretch",
            block="targeted_relief",
            duration_sec=90,
            sets=1,
            target_region="neck",
            pose_view_mode="front",
            diff_badge="Post-Workout Swapped",
            diff_note="Injected for stiff cervical rotation.",
            steps=GuidedStepCards(
                setup="Sit tall with one hand tucked gently behind lower back.",
                execution="Turn nose 45 degrees toward opposite armpit and nod gently; 45s/side.",
                breathing_cue="Slow 5-second exhales while keeping sternum lifted.",
                common_mistake="Slumping upper back forward.",
            ),
        ),
    ],
}


def _extra_warmup_exercises() -> list[ExerciseItem]:
    return [
        ExerciseItem(
            exercise_id="wu-extra-thoracic-opener",
            name="Extended Thoracic & Spine Wave",
            block="warmup",
            duration_sec=120,
            reps=8,
            sets=1,
            target_region="lower_back",
            pose_view_mode="side",
            diff_badge="Warm-Up Extended",
            diff_note="Added +2 min spinal priming for stiffness / winter chill.",
            steps=GuidedStepCards(
                setup="Kneel in tabletop inside your mat footprint with palms spread.",
                execution="Cycle slowly through ribcage circles and segmental cat-cow waves.",
                breathing_cue="4-second nasal inhale; 5-second slow mouth exhale.",
                common_mistake="Rushing through cold morning/noon spinal stiffness.",
            ),
        ),
        ExerciseItem(
            exercise_id="wu-extra-hip-ankle-primer",
            name="Extended Hip & Ankle Joint Lubrication",
            block="warmup",
            duration_sec=120,
            reps=8,
            sets=1,
            target_region="hip_girdle",
            pose_view_mode="front",
            diff_badge="Warm-Up Extended",
            diff_note="Added +2 min hip/ankle priming for high stiffness or cold weather.",
            steps=GuidedStepCards(
                setup="Half-kneel comfortably on the mat.",
                execution="Pulse gently forward into ankle dorsiflexion and gentle hip glide; 60s/side.",
                breathing_cue="Steady exhale into every gentle glide.",
                common_mistake="Bouncing into end-range cold joints.",
            ),
        ),
    ]


def _sanitize_name(name: str) -> str:
    lowered = name.lower()
    for banned in BANNED_IMPACT_TERMS:
        if banned in lowered:
            return "Zero-Impact Mat Posture Hold"
    return name


def _carry_forward_scale_ratio(reason: MissReason, stamina_rpe: int) -> float:
    """Return a strict 70-80% volume scale ratio based on miss reason and RPE."""
    if reason in (MissReason.too_stiff, MissReason.form_fatigue) or stamina_rpe >= 4:
        return 0.70
    if reason == MissReason.time_ran_out and stamina_rpe <= 3:
        return 0.80
    return 0.75


def _prioritize_missed_exercises(
    missed: list[MissedExerciseInput], max_count: int
) -> tuple[list[MissedExerciseInput], list[MissedExerciseInput]]:
    priority = {
        MissReason.too_stiff: 0,
        MissReason.form_fatigue: 1,
        MissReason.time_ran_out: 2,
        MissReason.space_issue: 3,
    }
    ordered = sorted(missed, key=lambda item: priority[item.reason])
    return ordered[:max_count], ordered[max_count:]


def _build_carried_forward_exercise(
    missed: MissedExerciseInput, stamina_rpe: int
) -> ExerciseItem:
    scale = _carry_forward_scale_ratio(missed.reason, stamina_rpe)
    orig_dur = missed.original_duration_sec or 300
    scaled_dur = max(30, int(round((orig_dur * scale) / 5.0) * 5))
    orig_reps = missed.original_reps
    scaled_reps = max(4, int(round(orig_reps * scale))) if orig_reps else None

    clean_name = _sanitize_name(missed.name)
    if missed.reason == MissReason.space_issue:
        clean_name = f"{clean_name} (Tight-Space Iso)"

    item = ExerciseItem(
        exercise_id=f"cf-{missed.exercise_id}",
        name=clean_name,
        block="main",
        duration_sec=scaled_dur,
        reps=scaled_reps,
        sets=2 if scaled_dur < 240 else 3,
        impact="zero_impact",
        floor_footprint="2.0m x 1.5m",
        target_region=missed.target_region or "full_body",
        pose_view_mode="side",
        diff_badge="Carried Forward",
        diff_note=(
            f"Carried forward ({missed.reason.value}) at {int(scale * 100)}% volume "
            f"({orig_dur}s -> {scaled_dur}s"
            + (f", {orig_reps} -> {scaled_reps} reps" if orig_reps and scaled_reps else "")
            + ")."
        ),
        scaled_from_duration_sec=orig_dur,
        scaled_from_reps=orig_reps,
        scale_ratio=scale,
        steps=GuidedStepCards(
            setup="Position inside your 2.0m x 1.5m mat space with joints warm before starting.",
            execution=(
                f"Perform {clean_name} at scaled {int(scale * 100)}% volume with unhurried 3-second control."
            ),
            breathing_cue="Exhale on exertion; avoid breath-holding if winter stiffness rises.",
            common_mistake="Attempting full prior volume or rushing reps to make up time.",
        ),
    )
    item.body_split = infer_body_split(item)
    return item


def _select_targeted_relief(
    flags: list[MuscleFlag], stamina_rpe: int, had_too_stiff: bool
) -> tuple[list[ExerciseItem], list[MuscleFlag]]:
    """Select 5-7 min (300-420s) targeted relief exercises for flagged regions."""
    unique_flags: list[MuscleFlag] = list(dict.fromkeys(flags))
    if not unique_flags:
        if stamina_rpe >= 4 or had_too_stiff:
            fallback = deepcopy(TARGETED_RELIEF_LIBRARY[MuscleFlag.lower_back])
            for ex in fallback:
                ex.diff_note = "Injected 5.5m winter recovery relief due to high RPE/stiffness."
            return fallback, []
        return [], []

    if len(unique_flags) == 1:
        items = deepcopy(TARGETED_RELIEF_LIBRARY[unique_flags[0]])
        return items, unique_flags

    # Multi-flag blend strictly capped in the 300-420s (5-7 min) budget
    selected: list[ExerciseItem] = []
    for flag in unique_flags[:3]:
        pool = deepcopy(TARGETED_RELIEF_LIBRARY[flag])
        selected.append(pool[0])
        if len(unique_flags) == 2:
            selected.append(pool[1])

    # Normalize durations to land cleanly within [300, 420] seconds
    total = sum(item.duration_sec for item in selected)
    if total > 420:
        per_item = max(60, int(round((390 / len(selected)) / 10.0) * 10))
        for item in selected:
            item.duration_sec = per_item
    elif total < 300:
        per_item = max(90, int(round((330 / len(selected)) / 10.0) * 10))
        for item in selected:
            item.duration_sec = per_item

    return selected, unique_flags


def _build_bath_recovery_note(
    bath_taken: bool,
    flags: list[MuscleFlag],
    stamina_rpe: int,
    cold_applied: bool,
    schedule_window: str = "",
) -> str:
    region_text = ", ".join(f.value.replace("_", " ") for f in flags) if flags else "whole-body posture"
    window_prefix = schedule_window.strip() or "Post-Session Recovery Protocol"
    bath_line = (
        "Prior bath noted: repeat a warm bath/shower after 4 min calm nasal breathing to lock in joint warmth."
        if bath_taken
        else "Prior bath skipped: consider a warm bath/shower right after decompression to melt stiffness before your next meal."
    )
    chill_line = " Extra hydration & warm protein recommended for cold-weather recovery." if cold_applied else ""
    rpe_line = " Keep afternoon sitting breaks every 45 min (high RPE)." if stamina_rpe >= 4 else ""
    return f"{window_prefix} ({region_text}): {bath_line}{chill_line}{rpe_line}"


def _enforce_duration_window(
    warmup: WarmupBlock,
    main: MainWorkoutBlock,
    post: PostWorkoutBlock,
    max_minutes: int,
    min_minutes: int,
    focus_mode: FocusMode = "full_body",
) -> tuple[MainWorkoutBlock, int]:
    """Enforce strict <=40 min ceiling while preserving warmup, carried-forward, and full-body balance."""
    max_sec = max_minutes * 60
    min_sec = min_minutes * 60

    fixed_sec = warmup.total_duration_sec + post.total_duration_sec
    available_main_sec = max(360, max_sec - fixed_sec)

    exercises = deepcopy(main.exercises)
    current_main_sec = sum(ex.duration_sec for ex in exercises)

    # Trim non-carried-forward moves first if over ceiling
    if current_main_sec > available_main_sec:
        carried = [ex for ex in exercises if ex.diff_badge == "Carried Forward"]
        baseline = [ex for ex in exercises if ex.diff_badge != "Carried Forward"]

        # Drop excess baseline moves while protecting lower/upper/core split in full_body mode
        while len(baseline) > 2 and (sum(e.duration_sec for e in carried) + sum(e.duration_sec for e in baseline)) > available_main_sec:
            if focus_mode == "full_body":
                all_now = carried + baseline
                split_counts: dict[str, int] = {}
                for e in all_now:
                    sp = infer_body_split(e)
                    split_counts[sp] = split_counts.get(sp, 0) + 1
                removable_idx = next(
                    (
                        i
                        for i in range(len(baseline) - 1, -1, -1)
                        if split_counts.get(infer_body_split(baseline[i]), 0) > 1
                    ),
                    None,
                )
                if removable_idx is None:
                    break
                baseline.pop(removable_idx)
            else:
                baseline.pop()

        combined = carried + baseline
        combined_sec = sum(e.duration_sec for e in combined)

        if combined_sec > available_main_sec and combined_sec > 0:
            ratio = available_main_sec / combined_sec
            for ex in combined:
                ex.duration_sec = max(60, int(round((ex.duration_sec * ratio) / 10.0) * 10))
                if ex.diff_note:
                    ex.diff_note += " Trimmed to stay <=40m."
                else:
                    ex.diff_note = "Duration calibrated to enforce ceiling."
            # Final hard clamp on longest item if rounding pushed over
            while sum(e.duration_sec for e in combined) > available_main_sec:
                longest = max(combined, key=lambda e: e.duration_sec)
                if longest.duration_sec <= 60:
                    break
                longest.duration_sec -= 15

        exercises = combined
        current_main_sec = sum(e.duration_sec for e in exercises)

    # Gently pad main workout inside target window if below min (without exceeding ceiling)
    total_sec = fixed_sec + current_main_sec
    if total_sec < min_sec and exercises:
        deficit = min(min_sec - total_sec, max_sec - total_sec)
        if deficit > 0:
            target = next((e for e in exercises if e.diff_badge != "Carried Forward"), exercises[0])
            target.duration_sec += deficit
            current_main_sec = sum(e.duration_sec for e in exercises)
            total_sec = fixed_sec + current_main_sec

    updated_main = MainWorkoutBlock(
        title=main.title,
        carried_forward_count=sum(1 for e in exercises if e.diff_badge == "Carried Forward"),
        exercises=exercises,
        total_duration_sec=current_main_sec,
    )
    return updated_main, total_sec


def mutate_next_day_plan(
    target_day_number: int,
    feedback: SessionFeedbackInput,
    weather: WeatherSnapshot,
    schedule_window: str | None = None,
    floor_space_footprint: str | None = None,
    max_minutes: int | None = None,
    focus_mode: FocusMode = "full_body",
) -> tuple[DayPlan, DayPlan, list[DiffBadgeInfo], DiffSummary]:
    """Deterministically mutate the target day's plan from prior session feedback."""
    settings = get_settings()
    effective_max_minutes = min(
        settings.max_workout_minutes,
        max_minutes if max_minutes is not None else settings.max_workout_minutes,
    )
    baseline = get_seed_day_plan(
        target_day_number,
        schedule_window=schedule_window,
        floor_space_footprint=floor_space_footprint,
        focus_mode=focus_mode,
        max_minutes=effective_max_minutes,
    )
    mutated = deepcopy(baseline)

    # 1. Warm-up extension evaluation
    had_too_stiff = any(m.reason == MissReason.too_stiff for m in feedback.missed_exercises)
    low_completion = feedback.completion_ratio < 0.70
    high_rpe = feedback.stamina_rpe >= 4
    cold_trigger = weather.cold_warmup_applied

    triggers = sum([had_too_stiff, low_completion, high_rpe, cold_trigger])
    warmup_exercises = deepcopy(baseline.warmup_block.exercises)
    extra_pool = _extra_warmup_exercises()
    extension_minutes = 0

    if triggers >= 1:
        warmup_exercises.append(extra_pool[0])
        extension_minutes += 2
    if triggers >= 2:
        warmup_exercises.append(extra_pool[1])
        extension_minutes += 2

    warmup_extended = extension_minutes > 0
    mutated.warmup_block = WarmupBlock(
        title="Extended Winter Spine & Joint Primer" if warmup_extended else baseline.warmup_block.title,
        extended=warmup_extended,
        extension_minutes=extension_minutes,
        weather_cold_trigger=cold_trigger,
        diff_badge="Warm-Up Extended" if warmup_extended else None,
        exercises=warmup_exercises,
        total_duration_sec=sum(e.duration_sec for e in warmup_exercises),
    )

    # 2. Main workout carry-forward (max 2 missed moves, 70-80% scaled volume)
    carried_inputs, dropped_inputs = _prioritize_missed_exercises(
        feedback.missed_exercises, settings.max_carry_forward_moves
    )
    carried_items = [_build_carried_forward_exercise(item, feedback.stamina_rpe) for item in carried_inputs]
    carried_source_ids = {item.exercise_id for item in carried_inputs}

    remaining_baseline = [
        ex for ex in deepcopy(baseline.main_workout.exercises) if ex.exercise_id not in carried_source_ids
    ]
    # Scale remaining baseline slightly if RPE is high (low stamina protection)
    if feedback.stamina_rpe >= 4:
        for ex in remaining_baseline:
            ex.duration_sec = max(120, int(round((ex.duration_sec * 0.85) / 10.0) * 10))
            ex.diff_note = "Scaled 85% for low-stamina RPE protection."

    combined_main = carried_items + remaining_baseline
    mutated.main_workout = MainWorkoutBlock(
        title=baseline.main_workout.title,
        carried_forward_count=len(carried_items),
        exercises=combined_main,
        total_duration_sec=sum(e.duration_sec for e in combined_main),
    )

    # 3. Mandatory Post-Workout Block: 5-7 min Targeted Relief + Full-Body Decompression
    relief_items, applied_flags = _select_targeted_relief(
        feedback.post_muscle_flags, feedback.stamina_rpe, had_too_stiff
    )
    decomp_items = default_decompression_exercises()
    relief_sec = sum(e.duration_sec for e in relief_items)
    decomp_sec = sum(e.duration_sec for e in decomp_items)
    bath_note = _build_bath_recovery_note(
        feedback.bath_taken,
        applied_flags,
        feedback.stamina_rpe,
        cold_trigger,
        schedule_window=mutated.schedule_window,
    )
    post_swapped = len(relief_items) > 0

    mutated.post_workout_block = PostWorkoutBlock(
        title="Targeted Relief + Full-Body Decompression",
        mandatory=True,
        swapped_for_flags=applied_flags,
        diff_badge="Post-Workout Swapped" if post_swapped else None,
        targeted_relief_duration_sec=relief_sec,
        targeted_relief_exercises=relief_items,
        decompression_exercises=decomp_items,
        total_duration_sec=relief_sec + decomp_sec,
        bath_recovery_note=bath_note,
    )

    # 4. Enforce strict 30-40 min ceiling
    mutated.main_workout, total_sec = _enforce_duration_window(
        mutated.warmup_block,
        mutated.main_workout,
        mutated.post_workout_block,
        max_minutes=effective_max_minutes,
        min_minutes=min(settings.min_workout_minutes, effective_max_minutes),
        focus_mode=focus_mode,
    )
    mutated.total_duration_sec = total_sec
    mutated.total_duration_minutes = round(total_sec / 60.0, 1)

    # 5. Build explicit diff badges (always returned so UI renders clear state)
    carried_names = [e.name for e in mutated.main_workout.exercises if e.diff_badge == "Carried Forward"]
    relief_names = [e.name for e in mutated.post_workout_block.targeted_relief_exercises]
    warmup_names = [
        e.name for e in mutated.warmup_block.exercises if e.diff_badge == "Warm-Up Extended"
    ]

    badges = [
        DiffBadgeInfo(
            label="Carried Forward",
            active=len(carried_names) > 0,
            reason=(
                f"{len(carried_names)} missed move(s) scaled to 70-80% volume."
                if carried_names
                else "No missed moves carried forward."
            ),
            affected_items=carried_names,
        ),
        DiffBadgeInfo(
            label="Post-Workout Swapped",
            active=post_swapped,
            reason=(
                f"Injected {round(relief_sec / 60.0, 1)}m targeted relief for "
                + (", ".join(f.value for f in applied_flags) if applied_flags else "high stiffness/RPE")
                + " before decompression."
                if post_swapped
                else "Standard full-body decompression active."
            ),
            affected_items=relief_names,
        ),
        DiffBadgeInfo(
            label="Warm-Up Extended",
            active=warmup_extended,
            reason=(
                f"Added +{extension_minutes}m spinal/joint primer "
                + ("(cold weather + stiffness)." if cold_trigger else "(stiffness / RPE).")
                if warmup_extended
                else "Standard warm-up duration maintained."
            ),
            affected_items=warmup_names,
        ),
    ]

    summary = DiffSummary(
        carried_forward_moves=carried_names,
        dropped_overflow_moves=[d.name for d in dropped_inputs],
        warmup_extension_minutes=extension_minutes,
        post_workout_injected_regions=applied_flags,
        targeted_relief_minutes=round(relief_sec / 60.0, 1),
        ceiling_enforced_minutes=settings.max_workout_minutes,
        weather_adjustment_applied=cold_trigger,
        bath_recovery_notes=bath_note,
    )

    return baseline, mutated, badges, summary
