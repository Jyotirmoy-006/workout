"""SQLAlchemy ORM models compatible with SQLite and PostgreSQL."""

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid4())


class UserProfileRecord(Base):
    """User-configured onboarding profile (absent until explicit Fresh Setup)."""

    __tablename__ = "user_profiles"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default="active")
    target_duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    days_per_week: Mapped[int] = mapped_column(Integer, nullable=False)
    preferred_time_window: Mapped[str] = mapped_column(String(80), nullable=False)
    goals_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    floor_space_footprint: Mapped[str] = mapped_column(String(64), nullable=False)
    equipment: Mapped[str] = mapped_column(String(120), nullable=False)
    cold_temp_threshold_c: Mapped[float] = mapped_column(Float, nullable=False, default=16.0)
    llm_provider: Mapped[str] = mapped_column(String(32), nullable=False, default="none")
    focus_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="full_body")
    template_applied: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    active_plan_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class WorkoutSessionRecord(Base):
    """A single scheduled workout session."""

    __tablename__ = "workout_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    day_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    scheduled_window: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    plan_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    feedback_entries: Mapped[list["SessionFeedbackRecord"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class SessionFeedbackRecord(Base):
    """Post-session or mid-session user feedback driving next-day mutations."""

    __tablename__ = "session_feedback"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    idempotency_key: Mapped[str | None] = mapped_column(
        String(128), nullable=True, unique=True, index=True
    )
    missed_exercises_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    post_muscle_flags_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    stamina_rpe: Mapped[int] = mapped_column(Integer, nullable=False)
    completion_ratio: Mapped[float] = mapped_column(Float, nullable=False)
    bath_taken: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    ambient_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    session: Mapped[WorkoutSessionRecord] = relationship(back_populates="feedback_entries")


class MutatedPlanRecord(Base):
    """Persisted next-day workout plan and diff metadata."""

    __tablename__ = "mutated_plans"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    source_session_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    target_day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    mutation_source: Mapped[str] = mapped_column(String(32), nullable=False, default="deterministic")
    weather_temp_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    baseline_plan_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    mutated_plan_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    diff_badges_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
