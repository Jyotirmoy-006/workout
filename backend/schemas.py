"""Pydantic v2 contracts for feedback ingestion, plan mutation, weather, and LLM adapters."""

from enum import Enum
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class MissReason(str, Enum):
    time_ran_out = "time_ran_out"
    too_stiff = "too_stiff"
    space_issue = "space_issue"
    form_fatigue = "form_fatigue"


class MuscleFlag(str, Enum):
    hip_girdle = "hip_girdle"
    lower_back = "lower_back"
    shoulders = "shoulders"
    calves = "calves"
    neck = "neck"


DiffBadgeLabel = Literal[
    "Carried Forward",
    "Post-Workout Swapped",
    "Warm-Up Extended",
]

FocusMode = Literal["full_body", "mobility", "posture"]
BodySplit = Literal["lower_body", "upper_body", "core", "warmup", "cooldown"]


class MissedExerciseInput(BaseModel):
    exercise_id: str = Field(..., min_length=1, max_length=80)
    name: str = Field(..., min_length=1, max_length=120)
    reason: MissReason
    target_region: str | None = Field(default=None, max_length=64)
    original_duration_sec: int | None = Field(default=None, ge=10, le=900)
    original_reps: int | None = Field(default=None, ge=1, le=100)


class SessionFeedbackInput(BaseModel):
    missed_exercises: list[MissedExerciseInput] = Field(default_factory=list)
    post_muscle_flags: list[MuscleFlag] = Field(default_factory=list)
    stamina_rpe: int = Field(..., ge=1, le=5)
    completion_ratio: float = Field(..., ge=0.0, le=1.0)
    bath_taken: bool = Field(default=False)
    ambient_temp_c: float | None = Field(default=None, ge=-30.0, le=55.0)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    idempotency_key: str | None = Field(default=None, max_length=128)


class FeedbackAliasInput(SessionFeedbackInput):
    """Alias payload for POST /feedback when session_id is supplied in body."""

    session_id: str = Field(default="session-day-1", min_length=1, max_length=64)
    day_number: int = Field(default=1, ge=1, le=7)


class GuidedStepCards(BaseModel):
    setup: str
    execution: str
    breathing_cue: str
    common_mistake: str


class ExerciseItem(BaseModel):
    exercise_id: str
    name: str
    block: Literal["warmup", "main", "targeted_relief", "decompression"]
    duration_sec: int = Field(..., ge=15, le=600)
    reps: int | None = Field(default=None, ge=1, le=60)
    sets: int = Field(default=1, ge=1, le=5)
    impact: Literal["zero_impact", "low_impact"] = "zero_impact"
    floor_footprint: str = ""
    target_region: str = "full_body"
    body_split: BodySplit | None = None
    pose_view_mode: Literal["side", "front"] = "side"
    steps: GuidedStepCards
    diff_badge: DiffBadgeLabel | None = None
    diff_note: str | None = None
    scaled_from_duration_sec: int | None = None
    scaled_from_reps: int | None = None
    scale_ratio: float | None = None

    @field_validator("name")
    @classmethod
    def forbid_running_and_jumping(cls, value: str) -> str:
        banned = ("run", "running", "jog", "jump", "jumping", "burpee", "plyo", "hop")
        lowered = value.lower()
        for word in banned:
            if word in lowered.split() or f"{word} " in lowered or lowered.endswith(word):
                raise ValueError(f"Zero running/jumping constraint violated by exercise '{value}'")
        return value


class WarmupBlock(BaseModel):
    title: str
    extended: bool = False
    extension_minutes: int = 0
    weather_cold_trigger: bool = False
    diff_badge: DiffBadgeLabel | None = None
    exercises: list[ExerciseItem]
    total_duration_sec: int


class MainWorkoutBlock(BaseModel):
    title: str
    carried_forward_count: int = 0
    exercises: list[ExerciseItem]
    total_duration_sec: int


class PostWorkoutBlock(BaseModel):
    title: str
    mandatory: Literal[True] = True
    swapped_for_flags: list[MuscleFlag] = Field(default_factory=list)
    diff_badge: DiffBadgeLabel | None = None
    targeted_relief_duration_sec: int
    targeted_relief_exercises: list[ExerciseItem]
    decompression_exercises: list[ExerciseItem]
    total_duration_sec: int
    bath_recovery_note: str


class DayPlan(BaseModel):
    day_number: int = Field(..., ge=1, le=7)
    title: str
    focus: str
    focus_mode: FocusMode = "full_body"
    schedule_window: str = ""
    floor_space_footprint: str = ""
    zero_equipment: Literal[True] = True
    zero_running_jumping: Literal[True] = True
    warmup_block: WarmupBlock
    main_workout: MainWorkoutBlock
    post_workout_block: PostWorkoutBlock
    total_duration_sec: int
    total_duration_minutes: float


class DiffBadgeInfo(BaseModel):
    label: DiffBadgeLabel
    active: bool
    reason: str
    affected_items: list[str] = Field(default_factory=list)


class WeatherSnapshot(BaseModel):
    temp_c: float | None = None
    cold_warmup_applied: bool = False
    source: Literal["open_meteo", "feedback_override", "offline_default"] = "offline_default"
    note: str = "Offline default indoor winter baseline."


class DiffSummary(BaseModel):
    carried_forward_moves: list[str] = Field(default_factory=list)
    dropped_overflow_moves: list[str] = Field(default_factory=list)
    warmup_extension_minutes: int = 0
    post_workout_injected_regions: list[MuscleFlag] = Field(default_factory=list)
    targeted_relief_minutes: float = 0.0
    ceiling_enforced_minutes: int = 40
    weather_adjustment_applied: bool = False
    bath_recovery_notes: str


class NextDayPlanRequest(BaseModel):
    session_id: str | None = None
    target_day_number: int | None = Field(default=None, ge=1, le=7)
    focus_mode: FocusMode | None = None
    feedback: SessionFeedbackInput | None = None
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    use_llm: bool = True


class NextDayPlanResponse(BaseModel):
    plan_id: str
    source_session_id: str | None = None
    target_day_number: int
    mutation_source: Literal["deterministic", "gemini_flash", "groq"] = "deterministic"
    llm_note: str | None = None
    weather: WeatherSnapshot
    diff_badges: list[DiffBadgeInfo]
    diff_summary: DiffSummary
    baseline_plan: DayPlan
    mutated_plan: DayPlan


class SessionFeedbackResponse(BaseModel):
    feedback_id: str
    session_id: str
    day_number: int
    recorded_at: str
    missed_count: int
    flagged_regions: list[MuscleFlag]
    stamina_rpe: int
    completion_ratio: float
    bath_taken: bool
    next_day_preview_badges: list[DiffBadgeLabel]


class LLMRefinementPatch(BaseModel):
    """Strict Pydantic validation contract for optional free-tier LLM coaching refinements."""

    coaching_headline: str = Field(..., min_length=4, max_length=140)
    bath_recovery_note: str = Field(..., min_length=10, max_length=320)
    carried_forward_cue: str | None = Field(default=None, max_length=200)
    warmup_note: str | None = Field(default=None, max_length=200)


class RegionCount(BaseModel):
    region: MuscleFlag
    count: int = Field(..., ge=1)


class SessionHistoryEntry(BaseModel):
    session_id: str
    day_number: int = Field(..., ge=1, le=7)
    scheduled_window: str
    status: str
    created_at: str
    stamina_rpe: int | None = Field(default=None, ge=1, le=5)
    completion_ratio: float | None = Field(default=None, ge=0.0, le=1.0)
    bath_taken: bool | None = None
    post_muscle_flags: list[MuscleFlag] = Field(default_factory=list)
    missed_count: int = 0
    mutated_plan_id: str | None = None
    target_day_number: int | None = None
    mutation_source: Literal["deterministic", "gemini_flash", "groq"] | None = None
    mutated_duration_minutes: float | None = None
    active_diff_badges: list[DiffBadgeLabel] = Field(default_factory=list)


class SessionHistoryResponse(BaseModel):
    total_sessions: int
    total_mutated_plans: int
    bath_taken_rate: float = Field(..., ge=0.0, le=1.0)
    avg_stamina_rpe: float | None = None
    top_flagged_regions: list[RegionCount] = Field(default_factory=list)
    items: list[SessionHistoryEntry] = Field(default_factory=list)


class UserProfileInput(BaseModel):
    target_duration_minutes: int = Field(..., ge=10, le=40)
    days_per_week: int = Field(..., ge=1, le=7)
    preferred_time_window: str = Field(..., min_length=1, max_length=80)
    goals: list[str] = Field(..., min_length=1)
    floor_space_footprint: str = Field(..., min_length=1, max_length=64)
    equipment: str = Field(..., min_length=1, max_length=120)
    cold_temp_threshold_c: float = Field(default=16.0, ge=-10.0, le=30.0)
    llm_provider: Literal["auto", "gemini", "groq", "none"] = "none"
    focus_mode: FocusMode = "full_body"
    use_seed_template: bool = False
    seed_day_number: int = Field(default=1, ge=1, le=7)


class UserProfileResponse(BaseModel):
    profile_id: str
    target_duration_minutes: int
    days_per_week: int
    preferred_time_window: str
    goals: list[str]
    floor_space_footprint: str
    equipment: str
    cold_temp_threshold_c: float
    llm_provider: Literal["auto", "gemini", "groq", "none"]
    focus_mode: FocusMode = "full_body"
    template_applied: bool
    active_plan: DayPlan | None = None
    created_at: str


class ProfileStatusResponse(BaseModel):
    configured: bool
    profile: UserProfileResponse | None = None


class TemplateApplyRequest(BaseModel):
    day_number: int = Field(default=1, ge=1, le=7)
    focus_mode: FocusMode | None = None


class ResetResponse(BaseModel):
    reset: bool
    configured: bool
    cleared_records: dict[str, int]
