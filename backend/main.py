"""FastAPI application entrypoint for the zero-investment posture & mobility backend."""

from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import engine, get_db, init_db
from backend.models import (
    MutatedPlanRecord,
    SessionFeedbackRecord,
    UserProfileRecord,
    WorkoutSessionRecord,
)
from backend.schemas import (
    DayPlan,
    DiffBadgeLabel,
    FeedbackAliasInput,
    MissReason,
    MuscleFlag,
    NextDayPlanRequest,
    NextDayPlanResponse,
    ProfileStatusResponse,
    RegionCount,
    ResetResponse,
    SessionFeedbackInput,
    SessionFeedbackResponse,
    SessionHistoryEntry,
    SessionHistoryResponse,
    TemplateApplyRequest,
    UserProfileInput,
    UserProfileResponse,
)
from backend.services.llm_adapter import refine_plan_with_free_llm
from backend.services.mutation_engine import mutate_next_day_plan
from backend.services.seed_loader import (
    build_custom_baseline_plan,
    get_all_seed_days,
    get_seed_day_plan,
)
from backend.services.weather_service import fetch_weather_snapshot


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Offline-first indoor posture & winter mobility mutation API (zero paid APIs).",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    web_index_path = Path(__file__).resolve().parent / "web" / "index.html"

    @app.get("/", response_class=HTMLResponse)
    def root_web_app():
        if web_index_path.exists():
            return HTMLResponse(content=web_index_path.read_text(encoding="utf-8"))
        return HTMLResponse(
            content="<html><body><h1>MattePosture API</h1><p>Visit <a href='/docs'>/docs</a></p></body></html>"
        )

    @app.get("/api-info")
    def api_info():
        return {
            "service": settings.app_name,
            "status": "ok",
            "docs": "/docs",
            "health": "/health",
            "profile": "/profile",
        }

    @app.get("/health")
    def health_check():
        return {
            "status": "ok",
            "app": settings.app_name,
            "db_dialect": engine.dialect.name,
            "llm_configured": bool(settings.gemini_api_key or settings.groq_api_key),
            "weather_hook_enabled": settings.enable_weather_hook,
        }

    @app.get("/plans/seed", response_model=list[DayPlan])
    def list_seed_plans():
        return get_all_seed_days()

    @app.get("/plans/seed/{day_number}", response_model=DayPlan)
    def get_seed_plan(day_number: int):
        if day_number < 1 or day_number > 7:
            raise HTTPException(status_code=400, detail="day_number must be between 1 and 7")
        return get_seed_day_plan(day_number)

    def _to_profile_response(row: UserProfileRecord) -> UserProfileResponse:
        active_plan = DayPlan.model_validate(row.active_plan_json) if row.active_plan_json else None
        return UserProfileResponse(
            profile_id=row.id,
            target_duration_minutes=row.target_duration_minutes,
            days_per_week=row.days_per_week,
            preferred_time_window=row.preferred_time_window,
            goals=list(row.goals_json or []),
            floor_space_footprint=row.floor_space_footprint,
            equipment=row.equipment,
            cold_temp_threshold_c=row.cold_temp_threshold_c,
            llm_provider=row.llm_provider,  # type: ignore[arg-type]
            focus_mode=row.focus_mode,  # type: ignore[arg-type]
            template_applied=row.template_applied,
            active_plan=active_plan,
            created_at=row.created_at.isoformat(),
        )

    @app.get("/profile", response_model=ProfileStatusResponse)
    def get_profile_status(db: Session = Depends(get_db)):
        row = db.get(UserProfileRecord, "active")
        if row is None:
            return ProfileStatusResponse(configured=False, profile=None)
        return ProfileStatusResponse(configured=True, profile=_to_profile_response(row))

    @app.post("/profile/setup", response_model=ProfileStatusResponse)
    def setup_profile(payload: UserProfileInput, db: Session = Depends(get_db)):
        resolved_focus = (
            "full_body"
            if "Full-Body Conditioning" in payload.goals
            else payload.focus_mode
        )
        if payload.use_seed_template:
            active_plan = get_seed_day_plan(
                payload.seed_day_number,
                schedule_window=payload.preferred_time_window,
                floor_space_footprint=payload.floor_space_footprint,
                focus_mode=resolved_focus,
                max_minutes=payload.target_duration_minutes,
            )
        else:
            active_plan = build_custom_baseline_plan(
                day_number=1,
                target_duration_minutes=payload.target_duration_minutes,
                schedule_window=payload.preferred_time_window,
                floor_space_footprint=payload.floor_space_footprint,
                goals=payload.goals,
                focus_mode=resolved_focus,
            )

        existing = db.get(UserProfileRecord, "active")
        if existing is None:
            existing = UserProfileRecord(
                id="active",
                target_duration_minutes=payload.target_duration_minutes,
                days_per_week=payload.days_per_week,
                preferred_time_window=payload.preferred_time_window,
                goals_json=payload.goals,
                floor_space_footprint=payload.floor_space_footprint,
                equipment=payload.equipment,
                cold_temp_threshold_c=payload.cold_temp_threshold_c,
                llm_provider=payload.llm_provider,
                focus_mode=resolved_focus,
                template_applied=payload.use_seed_template,
                active_plan_json=active_plan.model_dump(mode="json"),
            )
            db.add(existing)
        else:
            existing.target_duration_minutes = payload.target_duration_minutes
            existing.days_per_week = payload.days_per_week
            existing.preferred_time_window = payload.preferred_time_window
            existing.goals_json = payload.goals
            existing.floor_space_footprint = payload.floor_space_footprint
            existing.equipment = payload.equipment
            existing.cold_temp_threshold_c = payload.cold_temp_threshold_c
            existing.llm_provider = payload.llm_provider
            existing.focus_mode = resolved_focus
            existing.template_applied = payload.use_seed_template
            existing.active_plan_json = active_plan.model_dump(mode="json")

        db.commit()
        db.refresh(existing)
        return ProfileStatusResponse(configured=True, profile=_to_profile_response(existing))

    @app.post("/plans/template/apply", response_model=DayPlan)
    def apply_optional_template(req: TemplateApplyRequest, db: Session = Depends(get_db)):
        profile = db.get(UserProfileRecord, "active")
        if profile is None:
            raise HTTPException(
                status_code=400,
                detail="Complete Fresh Setup (/profile/setup) before applying the optional template.",
            )
        resolved_focus = req.focus_mode or profile.focus_mode or "full_body"
        plan = get_seed_day_plan(
            req.day_number,
            schedule_window=profile.preferred_time_window,
            floor_space_footprint=profile.floor_space_footprint,
            focus_mode=resolved_focus,  # type: ignore[arg-type]
            max_minutes=profile.target_duration_minutes,
        )
        profile.template_applied = True
        profile.active_plan_json = plan.model_dump(mode="json")
        db.commit()
        return plan

    @app.post("/reset", response_model=ResetResponse)
    def reset_workspace(db: Session = Depends(get_db)):
        mutated_count = db.query(MutatedPlanRecord).delete()
        feedback_count = db.query(SessionFeedbackRecord).delete()
        session_count = db.query(WorkoutSessionRecord).delete()
        profile_count = db.query(UserProfileRecord).delete()
        db.commit()
        return ResetResponse(
            reset=True,
            configured=False,
            cleared_records={
                "mutated_plans": mutated_count,
                "session_feedback": feedback_count,
                "workout_sessions": session_count,
                "user_profiles": profile_count,
            },
        )

    def _preview_badges(feedback: SessionFeedbackInput) -> list[DiffBadgeLabel]:
        badges: list[DiffBadgeLabel] = []
        if feedback.missed_exercises:
            badges.append("Carried Forward")
        if (
            feedback.post_muscle_flags
            or feedback.stamina_rpe >= 4
            or any(m.reason == MissReason.too_stiff for m in feedback.missed_exercises)
        ):
            badges.append("Post-Workout Swapped")
        if (
            any(m.reason == MissReason.too_stiff for m in feedback.missed_exercises)
            or feedback.stamina_rpe >= 4
            or feedback.completion_ratio < 0.70
            or (
                feedback.ambient_temp_c is not None
                and feedback.ambient_temp_c <= settings.cold_temp_threshold_c
            )
        ):
            badges.append("Warm-Up Extended")
        return badges

    def _persist_feedback(
        session_id: str,
        payload: SessionFeedbackInput,
        day_number: int,
        db: Session,
        header_idempotency_key: str | None = None,
    ) -> SessionFeedbackResponse:
        resolved_idem_key = payload.idempotency_key or header_idempotency_key
        if resolved_idem_key:
            existing_fb = (
                db.query(SessionFeedbackRecord)
                .filter(SessionFeedbackRecord.idempotency_key == resolved_idem_key)
                .first()
            )
            if existing_fb is not None:
                existing_sess = db.get(WorkoutSessionRecord, existing_fb.session_id)
                return SessionFeedbackResponse(
                    feedback_id=existing_fb.id,
                    session_id=existing_fb.session_id,
                    day_number=existing_sess.day_number if existing_sess else day_number,
                    recorded_at=existing_fb.created_at.isoformat(),
                    missed_count=len(existing_fb.missed_exercises_json),
                    flagged_regions=[MuscleFlag(f) for f in existing_fb.post_muscle_flags_json],
                    stamina_rpe=existing_fb.stamina_rpe,
                    completion_ratio=existing_fb.completion_ratio,
                    bath_taken=existing_fb.bath_taken,
                    next_day_preview_badges=_preview_badges(
                        SessionFeedbackInput(
                            missed_exercises=existing_fb.missed_exercises_json,
                            post_muscle_flags=existing_fb.post_muscle_flags_json,
                            stamina_rpe=existing_fb.stamina_rpe,
                            completion_ratio=existing_fb.completion_ratio,
                            bath_taken=existing_fb.bath_taken,
                            ambient_temp_c=existing_fb.ambient_temp_c,
                        )
                    ),
                )

        profile = db.get(UserProfileRecord, "active")
        session_row = db.get(WorkoutSessionRecord, session_id)
        if session_row is None:
            seed_plan = get_seed_day_plan(
                day_number,
                schedule_window=profile.preferred_time_window if profile else None,
                floor_space_footprint=profile.floor_space_footprint if profile else None,
            )
            session_row = WorkoutSessionRecord(
                id=session_id,
                day_number=day_number,
                scheduled_window=seed_plan.schedule_window,
                status="completed",
                plan_json=seed_plan.model_dump(mode="json"),
            )
            db.add(session_row)
            db.flush()

        fb_record = SessionFeedbackRecord(
            id=str(uuid4()),
            session_id=session_id,
            idempotency_key=resolved_idem_key,
            missed_exercises_json=[m.model_dump(mode="json") for m in payload.missed_exercises],
            post_muscle_flags_json=[f.value for f in payload.post_muscle_flags],
            stamina_rpe=payload.stamina_rpe,
            completion_ratio=payload.completion_ratio,
            bath_taken=payload.bath_taken,
            ambient_temp_c=payload.ambient_temp_c,
        )
        db.add(fb_record)
        db.commit()
        db.refresh(fb_record)

        return SessionFeedbackResponse(
            feedback_id=fb_record.id,
            session_id=session_id,
            day_number=session_row.day_number,
            recorded_at=datetime.now(timezone.utc).isoformat(),
            missed_count=len(payload.missed_exercises),
            flagged_regions=payload.post_muscle_flags,
            stamina_rpe=payload.stamina_rpe,
            completion_ratio=payload.completion_ratio,
            bath_taken=payload.bath_taken,
            next_day_preview_badges=_preview_badges(payload),
        )

    @app.post("/sessions/{session_id}/feedback", response_model=SessionFeedbackResponse)
    def submit_session_feedback(
        session_id: str,
        payload: SessionFeedbackInput,
        day_number: int = 1,
        idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
        db: Session = Depends(get_db),
    ):
        if day_number < 1 or day_number > 7:
            raise HTTPException(status_code=400, detail="day_number must be between 1 and 7")
        return _persist_feedback(session_id, payload, day_number, db, idempotency_key)

    @app.post("/feedback", response_model=SessionFeedbackResponse)
    def submit_feedback_alias(
        payload: FeedbackAliasInput,
        idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
        db: Session = Depends(get_db),
    ):
        return _persist_feedback(
            payload.session_id, payload, payload.day_number, db, idempotency_key
        )

    @app.get("/sessions/history", response_model=SessionHistoryResponse)
    def get_sessions_history(
        limit: int = Query(default=14, ge=1, le=50),
        db: Session = Depends(get_db),
    ):
        sessions = (
            db.query(WorkoutSessionRecord)
            .order_by(desc(WorkoutSessionRecord.created_at))
            .limit(limit)
            .all()
        )
        all_mutated = (
            db.query(MutatedPlanRecord)
            .order_by(desc(MutatedPlanRecord.created_at))
            .all()
        )
        mutated_by_session: dict[str, MutatedPlanRecord] = {}
        for mp in all_mutated:
            if mp.source_session_id and mp.source_session_id not in mutated_by_session:
                mutated_by_session[mp.source_session_id] = mp

        items: list[SessionHistoryEntry] = []
        rpe_values: list[int] = []
        bath_values: list[bool] = []
        region_counter: Counter[MuscleFlag] = Counter()

        for sess in sessions:
            latest_fb = (
                sorted(sess.feedback_entries, key=lambda r: r.created_at)[-1]
                if sess.feedback_entries
                else None
            )
            matched_plan = mutated_by_session.get(sess.id)

            flags: list[MuscleFlag] = []
            if latest_fb is not None:
                flags = [MuscleFlag(f) for f in latest_fb.post_muscle_flags_json]
                rpe_values.append(latest_fb.stamina_rpe)
                bath_values.append(bool(latest_fb.bath_taken))
                for flag in flags:
                    region_counter[flag] += 1

            active_badges: list[DiffBadgeLabel] = []
            mutated_minutes: float | None = None
            if matched_plan is not None:
                active_badges = [
                    b["label"]
                    for b in matched_plan.diff_badges_json
                    if b.get("active") and b.get("label")
                ]
                mutated_minutes = matched_plan.mutated_plan_json.get("total_duration_minutes")

            items.append(
                SessionHistoryEntry(
                    session_id=sess.id,
                    day_number=sess.day_number,
                    scheduled_window=sess.scheduled_window,
                    status=sess.status,
                    created_at=sess.created_at.isoformat(),
                    stamina_rpe=latest_fb.stamina_rpe if latest_fb else None,
                    completion_ratio=latest_fb.completion_ratio if latest_fb else None,
                    bath_taken=latest_fb.bath_taken if latest_fb else None,
                    post_muscle_flags=flags,
                    missed_count=len(latest_fb.missed_exercises_json) if latest_fb else 0,
                    mutated_plan_id=matched_plan.id if matched_plan else None,
                    target_day_number=matched_plan.target_day_number if matched_plan else None,
                    mutation_source=matched_plan.mutation_source if matched_plan else None,
                    mutated_duration_minutes=mutated_minutes,
                    active_diff_badges=active_badges,
                )
            )

        bath_rate = round(sum(1 for b in bath_values if b) / len(bath_values), 2) if bath_values else 0.0
        avg_rpe = round(sum(rpe_values) / len(rpe_values), 2) if rpe_values else None
        top_regions = [
            RegionCount(region=reg, count=cnt)
            for reg, cnt in region_counter.most_common()
        ]

        return SessionHistoryResponse(
            total_sessions=db.query(WorkoutSessionRecord).count(),
            total_mutated_plans=db.query(MutatedPlanRecord).count(),
            bath_taken_rate=bath_rate,
            avg_stamina_rpe=avg_rpe,
            top_flagged_regions=top_regions,
            items=items,
        )

    async def _generate_next_day_plan(
        req: NextDayPlanRequest,
        db: Session,
    ) -> NextDayPlanResponse:
        feedback: SessionFeedbackInput | None = req.feedback
        target_day = req.target_day_number

        if req.session_id:
            session_row = db.get(WorkoutSessionRecord, req.session_id)
            if feedback is None:
                if session_row is None:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            f"Session '{req.session_id}' was not found and no inline feedback "
                            "payload was provided. Submit POST /sessions/{id}/feedback first or pass 'feedback'."
                        ),
                    )
                if not session_row.feedback_entries:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            f"Session '{req.session_id}' has no recorded feedback and no inline "
                            "feedback payload was provided."
                        ),
                    )
                latest = sorted(session_row.feedback_entries, key=lambda r: r.created_at)[-1]
                feedback = SessionFeedbackInput(
                    missed_exercises=latest.missed_exercises_json,
                    post_muscle_flags=latest.post_muscle_flags_json,
                    stamina_rpe=latest.stamina_rpe,
                    completion_ratio=latest.completion_ratio,
                    bath_taken=latest.bath_taken,
                    ambient_temp_c=latest.ambient_temp_c,
                    latitude=req.latitude,
                    longitude=req.longitude,
                )
            if target_day is None and session_row is not None:
                target_day = (session_row.day_number % 7) + 1
        elif feedback is None:
            latest_global = (
                db.query(SessionFeedbackRecord)
                .order_by(desc(SessionFeedbackRecord.created_at))
                .first()
            )
            if latest_global is None:
                raise HTTPException(
                    status_code=404,
                    detail=(
                        "No prior session feedback found in database and no inline feedback payload "
                        "was provided. Submit POST /sessions/{id}/feedback or include 'feedback' in the request."
                    ),
                )
            feedback = SessionFeedbackInput(
                missed_exercises=latest_global.missed_exercises_json,
                post_muscle_flags=latest_global.post_muscle_flags_json,
                stamina_rpe=latest_global.stamina_rpe,
                completion_ratio=latest_global.completion_ratio,
                bath_taken=latest_global.bath_taken,
                ambient_temp_c=latest_global.ambient_temp_c,
                latitude=req.latitude,
                longitude=req.longitude,
            )
            if target_day is None and latest_global.session is not None:
                target_day = (latest_global.session.day_number % 7) + 1

        resolved_day = target_day or 2
        lat = req.latitude if req.latitude is not None else feedback.latitude
        lon = req.longitude if req.longitude is not None else feedback.longitude
        profile = db.get(UserProfileRecord, "active")

        weather = await fetch_weather_snapshot(
            latitude=lat,
            longitude=lon,
            ambient_temp_override_c=feedback.ambient_temp_c,
            cold_threshold_override_c=profile.cold_temp_threshold_c if profile else None,
        )

        resolved_focus = (
            req.focus_mode
            or (profile.focus_mode if profile else "full_body")
        )
        baseline, mutated, badges, summary = mutate_next_day_plan(
            target_day_number=resolved_day,
            feedback=feedback,
            weather=weather,
            schedule_window=profile.preferred_time_window if profile else None,
            floor_space_footprint=profile.floor_space_footprint if profile else None,
            max_minutes=profile.target_duration_minutes if profile else None,
            focus_mode=resolved_focus,  # type: ignore[arg-type]
        )

        mutation_source, llm_patch = await refine_plan_with_free_llm(
            mutated_plan=mutated,
            feedback=feedback,
            use_llm=req.use_llm,
        )
        llm_note: str | None = None
        if llm_patch is not None:
            mutated.post_workout_block.bath_recovery_note = llm_patch.bath_recovery_note
            summary.bath_recovery_notes = llm_patch.bath_recovery_note
            llm_note = llm_patch.coaching_headline

        plan_record = MutatedPlanRecord(
            id=str(uuid4()),
            source_session_id=req.session_id,
            target_day_number=resolved_day,
            mutation_source=mutation_source,
            weather_temp_c=weather.temp_c,
            baseline_plan_json=baseline.model_dump(mode="json"),
            mutated_plan_json=mutated.model_dump(mode="json"),
            diff_badges_json=[b.model_dump(mode="json") for b in badges],
        )
        db.add(plan_record)
        db.commit()

        return NextDayPlanResponse(
            plan_id=plan_record.id,
            source_session_id=req.session_id,
            target_day_number=resolved_day,
            mutation_source=mutation_source,
            llm_note=llm_note,
            weather=weather,
            diff_badges=badges,
            diff_summary=summary,
            baseline_plan=baseline,
            mutated_plan=mutated,
        )

    @app.post("/plans/next-day", response_model=NextDayPlanResponse)
    async def create_next_day_plan(req: NextDayPlanRequest, db: Session = Depends(get_db)):
        return await _generate_next_day_plan(req, db)

    @app.post("/next-day-plan", response_model=NextDayPlanResponse)
    async def create_next_day_plan_alias(req: NextDayPlanRequest, db: Session = Depends(get_db)):
        return await _generate_next_day_plan(req, db)

    return app


app = create_app()
