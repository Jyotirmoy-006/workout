import {
  DayPlan,
  DiffBadgeInfo,
  DiffSummary,
  ExerciseItem,
  MuscleFlag,
  NextDayPlanResponse,
  SessionFeedbackInput,
  UserOnboardingInput,
} from '../types/workout';

const OPTIONAL_TEMPLATE_DAY_1: DayPlan = {
  day_number: 1,
  title: 'Thoracic Reset & Posterior Chain Primer',
  focus: 'Unstick desk posture & activate glutes without impact',
  schedule_window: '',
  floor_space_footprint: '',
  zero_equipment: true,
  zero_running_jumping: true,
  warmup_block: {
    title: 'Winter Joint & Spine Primer',
    extended: false,
    extension_minutes: 0,
    weather_cold_trigger: false,
    diff_badge: null,
    total_duration_sec: 330,
    exercises: [
      {
        exercise_id: 'wu-neck-scap',
        name: 'Seated Cervical Chin Tucks & Scapular Rolls',
        block: 'warmup',
        duration_sec: 150,
        sets: 1,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'neck',
        pose_view_mode: 'front',
        steps: {
          setup: 'Sit tall cross-legged inside your 2m x 1.5m mat space with hands resting on thighs.',
          execution: 'Glide chin horizontally back 2 seconds, then trace slow backward shoulder circles.',
          breathing_cue: 'Inhale through nose as shoulders lift; 4-second exhale as blades glide down.',
          common_mistake: 'Tilting chin upward or shrugging ears toward the ceiling.',
        },
      },
      {
        exercise_id: 'wu-cat-cow',
        name: 'Slow Tempo Cat-Cow Spinal Wave',
        block: 'warmup',
        duration_sec: 180,
        reps: 10,
        sets: 1,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'lower_back',
        pose_view_mode: 'side',
        steps: {
          setup: 'Come to hands and knees with wrists under shoulders and knees under hips.',
          execution: 'Articulate one vertebra at a time, pausing 2 seconds at peak flexion and extension.',
          breathing_cue: 'Inhale gently as chest opens; exhale fully into cat arch.',
          common_mistake: 'Collapsing into the lower back instead of moving through mid-thoracic spine.',
        },
      },
    ],
  },
  main_workout: {
    title: 'Main Floor Strength & Posture',
    carried_forward_count: 0,
    total_duration_sec: 1260,
    exercises: [
      {
        exercise_id: 'd1-glute-bridge',
        name: 'Paused Floor Glute Bridge',
        block: 'main',
        duration_sec: 300,
        reps: 12,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'hip_girdle',
        pose_view_mode: 'side',
        steps: {
          setup: 'Lie supine with knees bent, feet hip-width apart and heels 20 cm from glutes.',
          execution: 'Tuck pelvis slightly, drive through whole feet, hold 3 seconds at top.',
          breathing_cue: 'Exhale steadily as you lift; inhale slowly during 3-second lowering.',
          common_mistake: 'Flaring ribcage and arching lumbar spine instead of squeezing glutes.',
        },
      },
      {
        exercise_id: 'd1-wall-angel',
        name: 'Floor Angel Thoracic Reach',
        block: 'main',
        duration_sec: 300,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'shoulders',
        pose_view_mode: 'front',
        steps: {
          setup: 'Lie on back with knees bent so lower back stays flat; arms in goal-post shape.',
          execution: 'Slide forearms slowly overhead without lifting wrists or lower ribs.',
          breathing_cue: 'Exhale slowly through pursed lips as arms slide overhead.',
          common_mistake: 'Popping mid-back off the mat.',
        },
      },
      {
        exercise_id: 'd1-bird-dog',
        name: 'Controlled Quadruped Bird-Dog',
        block: 'main',
        duration_sec: 360,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'lower_back',
        pose_view_mode: 'side',
        steps: {
          setup: 'Start in square tabletop position with core lightly braced.',
          execution: 'Extend opposite arm forward and heel back to hip height; pause 2 seconds.',
          breathing_cue: 'Exhale as limbs reach long; inhale returning to tabletop.',
          common_mistake: 'Swinging leg above hip level or twisting pelvis.',
        },
      },
      {
        exercise_id: 'd1-box-squat',
        name: 'Tempo Bodyweight Squat Hold',
        block: 'main',
        duration_sec: 300,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'hip_girdle',
        pose_view_mode: 'side',
        steps: {
          setup: 'Stand in place feet shoulder-width apart, arms counterbalanced forward.',
          execution: 'Lower 3 seconds, pause 2 seconds with chest tall, stand smoothly.',
          breathing_cue: 'Inhale on slow descent; exhale smoothly while standing.',
          common_mistake: 'Letting knees cave inward or lifting heels.',
        },
      },
    ],
  },
  post_workout_block: {
    title: 'Post-Workout Recovery & Decompression',
    mandatory: true,
    swapped_for_flags: [],
    diff_badge: null,
    targeted_relief_duration_sec: 0,
    targeted_relief_exercises: [],
    decompression_exercises: [
      {
        exercise_id: 'decomp-childs-pose-reach',
        name: "Child's Pose Reach",
        block: 'decompression',
        duration_sec: 90,
        sets: 1,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'lower_back',
        pose_view_mode: 'side',
        steps: {
          setup: 'Kneel on mat with big toes touching and knees comfortably wide.',
          execution: 'Sink hips toward heels and walk fingertips forward.',
          breathing_cue: '4-second nasal inhales into back ribs; 6-second soft exhales.',
          common_mistake: 'Hunching shoulders into ears.',
        },
      },
      {
        exercise_id: 'decomp-supine-spinal-twist',
        name: 'Supine Spinal Twist',
        block: 'decompression',
        duration_sec: 120,
        sets: 1,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'lower_back',
        pose_view_mode: 'side',
        steps: {
          setup: 'Lie on back, draw one knee up, open arms to a T.',
          execution: 'Guide knee across body 60s per side keeping opposite shoulder heavy.',
          breathing_cue: 'Exhale slowly to unwind lower back.',
          common_mistake: 'Prying opposite shoulder blade off the mat.',
        },
      },
      {
        exercise_id: 'decomp-chest-calf-reset',
        name: 'Chest/Calf Reset',
        block: 'decompression',
        duration_sec: 90,
        sets: 1,
        impact: 'zero_impact',
        floor_footprint: '2.0m x 1.5m',
        target_region: 'calves',
        pose_view_mode: 'side',
        steps: {
          setup: 'Stand upright at mat edge with hands clasped loosely behind hips.',
          execution: 'Open collarbones while stepping one heel back into a gentle calf stretch (45s/side).',
          breathing_cue: 'Calm inhale across chest; long exhale to drop heart rate before bath.',
          common_mistake: 'Locking the back knee rigidly.',
        },
      },
    ],
    total_duration_sec: 300,
    bath_recovery_note:
      'Cool down 4 minutes and follow your post-workout recovery routine.',
  },
  total_duration_sec: 1890,
  total_duration_minutes: 31.5,
};

const RELIEF_TEMPLATES: Record<MuscleFlag, ExerciseItem[]> = {
  hip_girdle: [
    {
      exercise_id: 'relief-hip-flexor-hold',
      name: 'Kneeling Hip Flexor Hold',
      block: 'targeted_relief',
      duration_sec: 120,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'hip_girdle',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      diff_note: 'Injected for hip_girdle stiffness flag.',
      steps: {
        setup: 'Half-kneel on your mat with back knee padded.',
        execution: 'Tuck tailbone gently and glide hips forward 3-5 cm; hold 60s/side.',
        breathing_cue: 'Long 5-second exhales to release hip flexors.',
        common_mistake: 'Arching the lower back.',
      },
    },
    {
      exercise_id: 'relief-figure-four-unwind',
      name: 'Figure-Four Hip Unwind',
      block: 'targeted_relief',
      duration_sec: 120,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'hip_girdle',
      pose_view_mode: 'front',
      diff_badge: 'Post-Workout Swapped',
      diff_note: 'Injected for hip_girdle rotators.',
      steps: {
        setup: 'Lie on back, cross ankle above opposite knee.',
        execution: 'Draw knee gently toward chest; hold 60s per side.',
        breathing_cue: 'Inhale into belly; soften hips deeper on exhale.',
        common_mistake: 'Lifting head or neck off the floor.',
      },
    },
    {
      exercise_id: 'relief-slow-bridge-mobility',
      name: 'Slow Bridge Mobility',
      block: 'targeted_relief',
      duration_sec: 120,
      reps: 8,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'hip_girdle',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      diff_note: 'Injected to restore hip extension.',
      steps: {
        setup: 'Lie supine with feet hip-width apart.',
        execution: 'Peel spine slowly off mat vertebra by vertebra, pause, peel down.',
        breathing_cue: 'Exhale rolling up; inhale rolling down.',
        common_mistake: 'Snapping hips upward quickly.',
      },
    },
  ],
  lower_back: [
    {
      exercise_id: 'relief-knees-to-chest',
      name: 'Knees-to-Chest Lumbar Rock',
      block: 'targeted_relief',
      duration_sec: 180,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'lower_back',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Lie on back hugging shins lightly.',
        execution: 'Rock gently side to side to decompress lumbar fascia.',
        breathing_cue: 'Slow nasal breathing into lower back.',
        common_mistake: 'Lifting shoulders off mat.',
      },
    },
    {
      exercise_id: 'relief-pelvic-tilt-release',
      name: 'Supine Pelvic Tilt & Breath Release',
      block: 'targeted_relief',
      duration_sec: 150,
      reps: 10,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'lower_back',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Lie supine with knees bent.',
        execution: 'Flatten lower back gently to mat for 3 seconds then release.',
        breathing_cue: 'Exhale settling lumbar.',
        common_mistake: 'Maximal ab bracing.',
      },
    },
  ],
  shoulders: [
    {
      exercise_id: 'relief-thread-needle-hold',
      name: 'Thread-the-Needle Thoracic Hold',
      block: 'targeted_relief',
      duration_sec: 180,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'shoulders',
      pose_view_mode: 'front',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Start in tabletop on mat.',
        execution: 'Thread arm under chest for 90s per side.',
        breathing_cue: 'Breathe between shoulder blades.',
        common_mistake: 'Shifting hips sideways.',
      },
    },
    {
      exercise_id: 'relief-scapular-slide-reset',
      name: 'Supine Scapular Slide Reset',
      block: 'targeted_relief',
      duration_sec: 150,
      reps: 8,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'shoulders',
      pose_view_mode: 'front',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Lie supine knees bent.',
        execution: 'Slide arms smoothly overhead keeping ribs down.',
        breathing_cue: 'Exhale on upward glide.',
        common_mistake: 'Shrugging ears.',
      },
    },
  ],
  calves: [
    {
      exercise_id: 'relief-soleus-pulse',
      name: 'Bent-Knee Soleus Pulse Stretch',
      block: 'targeted_relief',
      duration_sec: 180,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'calves',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Half-kneel with front heel pinned.',
        execution: 'Lean gently forward over front ankle.',
        breathing_cue: 'Calm nasal breaths.',
        common_mistake: 'Heel lifting off mat.',
      },
    },
    {
      exercise_id: 'relief-mat-calf-lengthener',
      name: 'Straight-Leg Mat Calf Lengthener',
      block: 'targeted_relief',
      duration_sec: 150,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'calves',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Short split stance on mat.',
        execution: 'Press back heel gently down 75s per side.',
        breathing_cue: 'Exhale into calf lengthening.',
        common_mistake: 'Turning back foot outward.',
      },
    },
  ],
  neck: [
    {
      exercise_id: 'relief-upper-trap-tilt',
      name: 'Upper Trap Gentle Tilt Hold',
      block: 'targeted_relief',
      duration_sec: 180,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'neck',
      pose_view_mode: 'front',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Sit tall with fingertips grounded beside hips.',
        execution: 'Tilt ear gently toward opposite shoulder 90s/side.',
        breathing_cue: 'Exhale to drop weighted shoulder.',
        common_mistake: 'Pulling head with hand.',
      },
    },
    {
      exercise_id: 'relief-suboccipital-tuck',
      name: 'Chin-Tuck Suboccipital Release',
      block: 'targeted_relief',
      duration_sec: 150,
      reps: 10,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'neck',
      pose_view_mode: 'side',
      diff_badge: 'Post-Workout Swapped',
      steps: {
        setup: 'Lie flat without pillow.',
        execution: 'Nod chin 1 cm toward throat for 5s holds.',
        breathing_cue: 'Soften jaw on exhale.',
        common_mistake: 'Pressing head hard into floor.',
      },
    },
  ],
};

/**
 * Explicitly user-triggered optional template builder (never auto-loaded on first launch).
 */
export function buildOptionalTemplateDay(
  dayNumber: number,
  profile: UserOnboardingInput
): DayPlan {
  const normalizedDay = ((dayNumber - 1) % 7) + 1;
  const plan: DayPlan = JSON.parse(JSON.stringify(OPTIONAL_TEMPLATE_DAY_1));
  const focusMode = profile.focus_mode ?? 'full_body';
  plan.day_number = normalizedDay;
  plan.focus_mode = focusMode;
  if (normalizedDay > 1) {
    plan.title = `Day ${normalizedDay} · ${OPTIONAL_TEMPLATE_DAY_1.title}`;
  }
  plan.schedule_window = profile.preferred_time_window;
  plan.floor_space_footprint = profile.floor_space_footprint;
  const stamp = (items: ExerciseItem[], fallbackSplit?: ExerciseItem['body_split']) =>
    items.map((ex) => ({
      ...ex,
      floor_footprint: profile.floor_space_footprint,
      body_split: ex.body_split ?? fallbackSplit ?? (ex.target_region === 'shoulders' ? 'upper_body' : ex.target_region === 'lower_back' ? 'core' : 'lower_body'),
    }));
  plan.warmup_block.exercises = stamp(plan.warmup_block.exercises, 'warmup');
  plan.main_workout.exercises = stamp(plan.main_workout.exercises);
  plan.post_workout_block.decompression_exercises = stamp(
    plan.post_workout_block.decompression_exercises,
    'cooldown'
  );
  plan.post_workout_block.bath_recovery_note = `${profile.preferred_time_window}: cool down 4m and follow your recovery routine.`;
  return plan;
}

export function buildOptionalTemplateDay1(profile: UserOnboardingInput): DayPlan {
  return buildOptionalTemplateDay(1, profile);
}

/**
 * Zero-template custom baseline builder derived strictly from user onboarding choices.
 */
export function buildCustomDayPlanFromProfile(
  profile: UserOnboardingInput,
  dayNumber: number = 1
): DayPlan {
  const focusMode = profile.focus_mode ?? 'full_body';
  const targetSec = Math.max(600, Math.min(2400, profile.target_duration_minutes * 60));
  const decompExercises: ExerciseItem[] = JSON.parse(
    JSON.stringify(OPTIONAL_TEMPLATE_DAY_1.post_workout_block.decompression_exercises)
  ).map((ex: ExerciseItem) => ({
    ...ex,
    floor_footprint: profile.floor_space_footprint,
    body_split: 'cooldown' as const,
  }));
  const decompSec = decompExercises.reduce((s, e) => s + e.duration_sec, 0);
  const warmupDuration = profile.target_duration_minutes <= 25 ? 180 : 240;
  const remaining = Math.max(270, targetSec - warmupDuration - decompSec);

  const warmupEx: ExerciseItem = {
    exercise_id: 'custom-wu-joint-primer',
    name: 'Controlled Full-Body Joint Primer',
    block: 'warmup',
    duration_sec: warmupDuration,
    reps: 8,
    sets: 1,
    impact: 'zero_impact',
    floor_footprint: profile.floor_space_footprint,
    target_region: 'lower_back',
    body_split: 'warmup',
    pose_view_mode: 'side',
    steps: {
      setup: `Center yourself inside your ${profile.floor_space_footprint} space.`,
      execution: 'Move calmly through shoulder circles, hip hinges, and spinal articulation.',
      breathing_cue: '4-second nasal inhale; 5-second slow exhale.',
      common_mistake: 'Rushing range of motion before joints warm up.',
    },
  };

  let mainExercises: ExerciseItem[];
  if (focusMode === 'full_body') {
    const perMain = Math.max(90, Math.min(480, Math.floor(remaining / 3 / 10) * 10));
    mainExercises = [
      {
        exercise_id: 'custom-main-lower-squat-bridge',
        name: 'Tempo Squat & Glute Bridge Combo',
        block: 'main',
        duration_sec: perMain,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: profile.floor_space_footprint,
        target_region: 'hip_girdle',
        body_split: 'lower_body',
        pose_view_mode: 'side',
        steps: {
          setup: `Stand or lie supine inside ${profile.floor_space_footprint}.`,
          execution: 'Perform controlled squats or glute bridges with a 2-second top pause.',
          breathing_cue: 'Exhale on effort; inhale on controlled lowering.',
          common_mistake: 'Rushing depth or flaring lower ribs.',
        },
      },
      {
        exercise_id: 'custom-main-upper-push-reach',
        name: 'Knee-Down Tempo Push-Up & Floor Angel',
        block: 'main',
        duration_sec: perMain,
        reps: 8,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: profile.floor_space_footprint,
        target_region: 'shoulders',
        body_split: 'upper_body',
        pose_view_mode: 'front',
        steps: {
          setup: 'Place hands shoulder-width in knee plank inside mat perimeter.',
          execution: 'Lower chest for 3 seconds, press smoothly without shrugging shoulders.',
          breathing_cue: 'Inhale on descent; exhale pressing up.',
          common_mistake: 'Elbows flaring out or head dropping forward.',
        },
      },
      {
        exercise_id: 'custom-main-core-bird-dog',
        name: 'Controlled Bird-Dog Core Hold',
        block: 'main',
        duration_sec: perMain,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: profile.floor_space_footprint,
        target_region: 'lower_back',
        body_split: 'core',
        pose_view_mode: 'side',
        steps: {
          setup: 'Start in a square tabletop position with core lightly braced.',
          execution: 'Extend opposite arm and leg cleanly; hold 2 seconds without hip shift.',
          breathing_cue: 'Exhale as limbs reach; inhale returning.',
          common_mistake: 'Twisting the pelvis toward the ceiling.',
        },
      },
    ];
  } else {
    const perMain = Math.max(120, Math.min(600, Math.floor(remaining / 2 / 10) * 10));
    mainExercises = [
      {
        exercise_id: 'custom-main-posture-bridge',
        name: 'Paused Floor Glute & Pelvic Brace',
        block: 'main',
        duration_sec: perMain,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: profile.floor_space_footprint,
        target_region: 'hip_girdle',
        body_split: 'lower_body',
        pose_view_mode: 'side',
        steps: {
          setup: `Lie supine inside ${profile.floor_space_footprint} with knees bent.`,
          execution: 'Lift hips smoothly, hold 3 seconds at top, lower slowly.',
          breathing_cue: 'Exhale on lift; inhale on controlled descent.',
          common_mistake: 'Arching the lower back instead of engaging glutes.',
        },
      },
      {
        exercise_id: 'custom-main-thoracic-reach',
        name: 'Tabletop Reach & Core Hold',
        block: 'main',
        duration_sec: perMain,
        reps: 10,
        sets: 3,
        impact: 'zero_impact',
        floor_footprint: profile.floor_space_footprint,
        target_region: 'shoulders',
        body_split: 'core',
        pose_view_mode: 'front',
        steps: {
          setup: 'Come to hands and knees with steady core brace.',
          execution: 'Extend opposite arm and leg cleanly; pause 2 seconds.',
          breathing_cue: 'Exhale as limbs reach; inhale returning.',
          common_mistake: 'Shifting hips sideways.',
        },
      },
    ];
  }

  const mainSec = mainExercises.reduce((s, e) => s + e.duration_sec, 0);
  const totalSec = warmupDuration + mainSec + decompSec;
  return {
    day_number: ((dayNumber - 1) % 7) + 1,
    title:
      focusMode === 'full_body'
        ? `Day ${((dayNumber - 1) % 7) + 1} · Full-Body Baseline (${profile.preferred_time_window})`
        : `Day ${((dayNumber - 1) % 7) + 1} · Custom Baseline (${profile.preferred_time_window})`,
    focus: `Goals (${focusMode}): ${profile.goals.join(', ')} · Equipment: ${profile.equipment}`,
    focus_mode: focusMode,
    schedule_window: profile.preferred_time_window,
    floor_space_footprint: profile.floor_space_footprint,
    zero_equipment: true,
    zero_running_jumping: true,
    warmup_block: {
      title: 'Custom Joint & Spine Warm-Up',
      extended: false,
      extension_minutes: 0,
      weather_cold_trigger: false,
      diff_badge: null,
      exercises: [warmupEx],
      total_duration_sec: warmupDuration,
    },
    main_workout: {
      title: focusMode === 'full_body' ? 'Full-Body Main Block' : 'Custom Main Block',
      carried_forward_count: 0,
      exercises: mainExercises,
      total_duration_sec: mainSec,
    },
    post_workout_block: {
      title: 'Cooldown, Recovery & Decompression',
      mandatory: true,
      swapped_for_flags: [],
      diff_badge: null,
      targeted_relief_duration_sec: 0,
      targeted_relief_exercises: [],
      decompression_exercises: decompExercises,
      total_duration_sec: decompSec,
      bath_recovery_note: `${profile.preferred_time_window}: finish decompression and follow your recovery routine.`,
    },
    total_duration_sec: totalSec,
    total_duration_minutes: Number((totalSec / 60).toFixed(1)),
  };
}

function selectTargetedReliefOffline(
  flags: MuscleFlag[],
  staminaRpe: number,
  hadTooStiff: boolean,
  footprint: string
): { items: ExerciseItem[]; appliedFlags: MuscleFlag[] } {
  const uniqueFlags: MuscleFlag[] = Array.from(new Set(flags));
  const stamp = (ex: ExerciseItem): ExerciseItem => ({
    ...ex,
    floor_footprint: footprint,
    body_split: 'cooldown',
  });

  if (uniqueFlags.length === 0) {
    if (staminaRpe >= 4 || hadTooStiff) {
      const fallback = (JSON.parse(JSON.stringify(RELIEF_TEMPLATES.lower_back)) as ExerciseItem[]).map(
        (ex) => ({
          ...stamp(ex),
          diff_note: 'Injected winter recovery relief due to high RPE/stiffness.',
        })
      );
      return { items: fallback, appliedFlags: [] };
    }
    return { items: [], appliedFlags: [] };
  }

  if (uniqueFlags.length === 1) {
    const items = (JSON.parse(JSON.stringify(RELIEF_TEMPLATES[uniqueFlags[0]])) as ExerciseItem[]).map(stamp);
    return { items, appliedFlags: uniqueFlags };
  }

  // Multi-flag blend strictly capped in the 300-420s (5-7 min) budget, mirroring Python backend
  const selected: ExerciseItem[] = [];
  for (const flag of uniqueFlags.slice(0, 3)) {
    const pool = (JSON.parse(JSON.stringify(RELIEF_TEMPLATES[flag])) as ExerciseItem[]).map(stamp);
    selected.push(pool[0]);
    if (uniqueFlags.length === 2 && pool[1]) {
      selected.push(pool[1]);
    }
  }

  const total = selected.reduce((s, item) => s + item.duration_sec, 0);
  if (total > 420) {
    const perItem = Math.max(60, Math.round(390 / selected.length / 10) * 10);
    selected.forEach((item) => {
      item.duration_sec = perItem;
    });
  } else if (total < 300) {
    const perItem = Math.max(90, Math.round(330 / selected.length / 10) * 10);
    selected.forEach((item) => {
      item.duration_sec = perItem;
    });
  }

  return { items: selected, appliedFlags: uniqueFlags };
}

/**
 * Deterministic offline mirror of the backend mutation engine so the mobile client
 * produces identical Next-Day mutations when disconnected from FastAPI.
 */
export function buildOfflineNextDayMutation(
  baseline: DayPlan,
  feedback: SessionFeedbackInput,
  profile?: UserOnboardingInput | null
): NextDayPlanResponse {
  const baselineCopy: DayPlan = JSON.parse(JSON.stringify(baseline));
  const mutated: DayPlan = JSON.parse(JSON.stringify(baseline));
  mutated.day_number = (baseline.day_number % 7) + 1;

  const coldThreshold = profile?.cold_temp_threshold_c ?? 16;
  const maxMinutes = Math.min(40, profile?.target_duration_minutes ?? 40);
  const maxTotalSec = maxMinutes * 60;
  const footprint = profile?.floor_space_footprint || baseline.floor_space_footprint || 'Mat Space';
  const windowLabel = profile?.preferred_time_window || baseline.schedule_window || 'Session Recovery';

  const hadTooStiff = feedback.missed_exercises.some((m) => m.reason === 'too_stiff');
  const coldTrigger =
    feedback.ambient_temp_c !== undefined &&
    feedback.ambient_temp_c !== null &&
    feedback.ambient_temp_c <= coldThreshold;
  const warmupExtended =
    hadTooStiff || feedback.stamina_rpe >= 4 || feedback.completion_ratio < 0.7 || coldTrigger;

  if (warmupExtended) {
    mutated.warmup_block.extended = true;
    mutated.warmup_block.extension_minutes = 2;
    mutated.warmup_block.weather_cold_trigger = coldTrigger;
    mutated.warmup_block.diff_badge = 'Warm-Up Extended';
    mutated.warmup_block.exercises.push({
      exercise_id: 'wu-extra-thoracic-opener',
      name: 'Extended Thoracic & Spine Wave',
      block: 'warmup',
      duration_sec: 120,
      reps: 8,
      sets: 1,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: 'lower_back',
      pose_view_mode: 'side',
      diff_badge: 'Warm-Up Extended',
      diff_note: 'Offline extended warm-up (+2m) for stiffness / winter chill.',
      steps: {
        setup: 'Kneel in tabletop inside your mat footprint.',
        execution: 'Cycle slowly through ribcage circles and segmental cat-cow.',
        breathing_cue: '4s nasal inhale; 5s slow exhale.',
        common_mistake: 'Rushing cold spinal joints.',
      },
    });
    mutated.warmup_block.total_duration_sec += 120;
  }

  const carriedInputs = feedback.missed_exercises.slice(0, 2);
  const carriedItems: ExerciseItem[] = carriedInputs.map((m) => {
    const scale =
      m.reason === 'too_stiff' || m.reason === 'form_fatigue' || feedback.stamina_rpe >= 4
        ? 0.7
        : m.reason === 'time_ran_out' && feedback.stamina_rpe <= 3
        ? 0.8
        : 0.75;
    const origDur = m.original_duration_sec ?? 300;
    const scaledDur = Math.max(60, Math.round((origDur * scale) / 5) * 5);
    return {
      exercise_id: `cf-${m.exercise_id}`,
      name: m.reason === 'space_issue' ? `${m.name} (Tight-Space Iso)` : m.name,
      block: 'main',
      duration_sec: scaledDur,
      reps: m.original_reps ? Math.max(4, Math.round(m.original_reps * scale)) : null,
      sets: 2,
      impact: 'zero_impact',
      floor_footprint: '2.0m x 1.5m',
      target_region: m.target_region ?? 'full_body',
      pose_view_mode: 'side',
      diff_badge: 'Carried Forward',
      diff_note: `Carried forward (${m.reason}) at ${Math.round(scale * 100)}% volume.`,
      scaled_from_duration_sec: origDur,
      scaled_from_reps: m.original_reps ?? null,
      scale_ratio: scale,
      steps: {
        setup: 'Position inside your 2.0m x 1.5m mat perimeter.',
        execution: `Execute at ${Math.round(scale * 100)}% scaled volume with calm 3s tempo.`,
        breathing_cue: 'Exhale on effort; steady nasal rhythm.',
        common_mistake: 'Rushing reps to make up prior missed work.',
      },
    };
  });

  const carriedIds = new Set(carriedInputs.map((m) => m.exercise_id));
  const remainingMain = mutated.main_workout.exercises.filter((e) => !carriedIds.has(e.exercise_id));
  mutated.main_workout.exercises = [...carriedItems, ...remainingMain];
  mutated.main_workout.carried_forward_count = carriedItems.length;

  const { items: reliefItems, appliedFlags } = selectTargetedReliefOffline(
    feedback.post_muscle_flags,
    feedback.stamina_rpe,
    hadTooStiff,
    footprint
  );
  const reliefSec = reliefItems.reduce((s: number, e: ExerciseItem) => s + e.duration_sec, 0);
  const decompSec = mutated.post_workout_block.decompression_exercises.reduce(
    (s, e) => s + e.duration_sec,
    0
  );

  mutated.post_workout_block.targeted_relief_exercises = reliefItems;
  mutated.post_workout_block.targeted_relief_duration_sec = reliefSec;
  mutated.post_workout_block.swapped_for_flags = appliedFlags;
  mutated.post_workout_block.diff_badge = reliefItems.length > 0 ? 'Post-Workout Swapped' : null;
  mutated.post_workout_block.total_duration_sec = reliefSec + decompSec;
  mutated.post_workout_block.bath_recovery_note = feedback.bath_taken
    ? `${windowLabel}: prior bath noted — repeat warm bath/shower after 4m cool-down.`
    : `${windowLabel}: take a warm bath/shower after decompression to ease stiffness before your next meal.`;

  // Enforce strict <= configured ceiling (never above 40 min)
  const maxMainSec = Math.max(
    420,
    maxTotalSec - mutated.warmup_block.total_duration_sec - mutated.post_workout_block.total_duration_sec
  );
  let mainSec = mutated.main_workout.exercises.reduce((s, e) => s + e.duration_sec, 0);
  if (mainSec > maxMainSec) {
    const ratio = maxMainSec / mainSec;
    mutated.main_workout.exercises = mutated.main_workout.exercises.map((e) => ({
      ...e,
      duration_sec: Math.max(60, Math.floor((e.duration_sec * ratio) / 10) * 10),
    }));
    mainSec = mutated.main_workout.exercises.reduce((s, e) => s + e.duration_sec, 0);
  }
  mutated.main_workout.total_duration_sec = mainSec;
  mutated.total_duration_sec =
    mutated.warmup_block.total_duration_sec + mainSec + mutated.post_workout_block.total_duration_sec;
  mutated.total_duration_minutes = Number((mutated.total_duration_sec / 60).toFixed(1));

  const badges: DiffBadgeInfo[] = [
    {
      label: 'Carried Forward',
      active: carriedItems.length > 0,
      reason:
        carriedItems.length > 0
          ? `${carriedItems.length} missed move(s) scaled to 70-80% volume.`
          : 'No missed moves carried forward.',
      affected_items: carriedItems.map((e) => e.name),
    },
    {
      label: 'Post-Workout Swapped',
      active: reliefItems.length > 0,
      reason:
        reliefItems.length > 0
          ? `Injected ${(reliefSec / 60).toFixed(1)}m targeted relief before decompression.`
          : 'Standard decompression active.',
      affected_items: reliefItems.map((e: ExerciseItem) => e.name),
    },
    {
      label: 'Warm-Up Extended',
      active: warmupExtended,
      reason: warmupExtended
        ? 'Extended spinal & joint primer active.'
        : 'Standard warm-up duration.',
      affected_items: warmupExtended ? ['Extended Thoracic & Spine Wave'] : [],
    },
  ];

  const summary: DiffSummary = {
    carried_forward_moves: carriedItems.map((e) => e.name),
    dropped_overflow_moves: feedback.missed_exercises.slice(2).map((m) => m.name),
    warmup_extension_minutes: mutated.warmup_block.extension_minutes,
    post_workout_injected_regions: feedback.post_muscle_flags,
    targeted_relief_minutes: Number((reliefSec / 60).toFixed(1)),
    ceiling_enforced_minutes: maxMinutes,
    weather_adjustment_applied: coldTrigger,
    bath_recovery_notes: mutated.post_workout_block.bath_recovery_note,
  };

  return {
    plan_id: `offline-${Date.now()}`,
    source_session_id: 'offline-session',
    target_day_number: mutated.day_number,
    mutation_source: 'deterministic',
    llm_note: 'Generated by offline deterministic cache engine.',
    weather: {
      temp_c: feedback.ambient_temp_c ?? null,
      cold_warmup_applied: coldTrigger,
      source: 'offline_default',
      note: 'Offline cache mode active.',
    },
    diff_badges: badges,
    diff_summary: summary,
    baseline_plan: baselineCopy,
    mutated_plan: mutated,
  };
}
