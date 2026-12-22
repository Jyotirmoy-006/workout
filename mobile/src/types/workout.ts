export type MissReason = 'time_ran_out' | 'too_stiff' | 'space_issue' | 'form_fatigue';

export type MuscleFlag = 'hip_girdle' | 'lower_back' | 'shoulders' | 'calves' | 'neck';

export type DiffBadgeLabel = 'Carried Forward' | 'Post-Workout Swapped' | 'Warm-Up Extended';

export type FocusMode = 'full_body' | 'mobility' | 'posture';
export type BodySplit = 'lower_body' | 'upper_body' | 'core' | 'warmup' | 'cooldown';

export interface GuidedStepCards {
  setup: string;
  execution: string;
  breathing_cue: string;
  common_mistake: string;
}

export interface ExerciseItem {
  exercise_id: string;
  name: string;
  block: 'warmup' | 'main' | 'targeted_relief' | 'decompression';
  duration_sec: number;
  reps?: number | null;
  sets: number;
  impact: 'zero_impact' | 'low_impact';
  floor_footprint: string;
  target_region: string;
  body_split?: BodySplit | null;
  pose_view_mode: 'side' | 'front';
  steps: GuidedStepCards;
  diff_badge?: DiffBadgeLabel | null;
  diff_note?: string | null;
  scaled_from_duration_sec?: number | null;
  scaled_from_reps?: number | null;
  scale_ratio?: number | null;
}

export interface WarmupBlock {
  title: string;
  extended: boolean;
  extension_minutes: number;
  weather_cold_trigger: boolean;
  diff_badge?: DiffBadgeLabel | null;
  exercises: ExerciseItem[];
  total_duration_sec: number;
}

export interface MainWorkoutBlock {
  title: string;
  carried_forward_count: number;
  exercises: ExerciseItem[];
  total_duration_sec: number;
}

export interface PostWorkoutBlock {
  title: string;
  mandatory: true;
  swapped_for_flags: MuscleFlag[];
  diff_badge?: DiffBadgeLabel | null;
  targeted_relief_duration_sec: number;
  targeted_relief_exercises: ExerciseItem[];
  decompression_exercises: ExerciseItem[];
  total_duration_sec: number;
  bath_recovery_note: string;
}

export interface DayPlan {
  day_number: number;
  title: string;
  focus: string;
  focus_mode?: FocusMode;
  schedule_window: string;
  floor_space_footprint: string;
  zero_equipment: true;
  zero_running_jumping: true;
  warmup_block: WarmupBlock;
  main_workout: MainWorkoutBlock;
  post_workout_block: PostWorkoutBlock;
  total_duration_sec: number;
  total_duration_minutes: number;
}

export interface DiffBadgeInfo {
  label: DiffBadgeLabel;
  active: boolean;
  reason: string;
  affected_items: string[];
}

export interface WeatherSnapshot {
  temp_c?: number | null;
  cold_warmup_applied: boolean;
  source: 'open_meteo' | 'feedback_override' | 'offline_default';
  note: string;
}

export interface DiffSummary {
  carried_forward_moves: string[];
  dropped_overflow_moves: string[];
  warmup_extension_minutes: number;
  post_workout_injected_regions: MuscleFlag[];
  targeted_relief_minutes: number;
  ceiling_enforced_minutes: number;
  weather_adjustment_applied: boolean;
  bath_recovery_notes: string;
}

export interface MissedExerciseInput {
  exercise_id: string;
  name: string;
  reason: MissReason;
  target_region?: string;
  original_duration_sec?: number;
  original_reps?: number | null;
}

export interface SessionFeedbackInput {
  missed_exercises: MissedExerciseInput[];
  post_muscle_flags: MuscleFlag[];
  stamina_rpe: number;
  completion_ratio: number;
  bath_taken: boolean;
  ambient_temp_c?: number | null;
}

export interface NextDayPlanResponse {
  plan_id: string;
  source_session_id?: string | null;
  target_day_number: number;
  mutation_source: 'deterministic' | 'gemini_flash' | 'groq';
  llm_note?: string | null;
  weather: WeatherSnapshot;
  diff_badges: DiffBadgeInfo[];
  diff_summary: DiffSummary;
  baseline_plan: DayPlan;
  mutated_plan: DayPlan;
}

export interface RegionCount {
  region: MuscleFlag;
  count: number;
}

export interface SessionHistoryEntry {
  session_id: string;
  day_number: number;
  scheduled_window: string;
  status: string;
  created_at: string;
  stamina_rpe?: number | null;
  completion_ratio?: number | null;
  bath_taken?: boolean | null;
  post_muscle_flags: MuscleFlag[];
  missed_count: number;
  mutated_plan_id?: string | null;
  target_day_number?: number | null;
  mutation_source?: 'deterministic' | 'gemini_flash' | 'groq' | null;
  mutated_duration_minutes?: number | null;
  active_diff_badges: DiffBadgeLabel[];
}

export interface SessionHistoryResponse {
  total_sessions: number;
  total_mutated_plans: number;
  bath_taken_rate: number;
  avg_stamina_rpe?: number | null;
  top_flagged_regions: RegionCount[];
  items: SessionHistoryEntry[];
}

export type LlmProviderChoice = 'none' | 'auto' | 'gemini' | 'groq';

export interface UserOnboardingInput {
  target_duration_minutes: number;
  days_per_week: number;
  preferred_time_window: string;
  goals: string[];
  floor_space_footprint: string;
  equipment: string;
  cold_temp_threshold_c: number;
  llm_provider: LlmProviderChoice;
  focus_mode?: FocusMode;
  api_base_url: string;
  use_seed_template: boolean;
  seed_day_number?: number;
}

export interface QueuedFeedbackItem {
  idempotencyKey: string;
  sessionId: string;
  dayNumber: number;
  targetDayNumber: number;
  feedback: SessionFeedbackInput;
  queuedAt: string;
  attempts: number;
  lastError?: string | null;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline_queued';
