"""SQLite and PostgreSQL-ready SQLAlchemy database configuration."""

import os
from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.config import get_settings


class Base(DeclarativeBase):
    """Declarative base for ORM models."""


def normalize_database_url(url: str) -> str:
    """Normalize postgres:// URIs from Neon/Supabase/Render for SQLAlchemy 2.0.

    On Vercel serverless functions, the bundle directory is read-only; if
    DATABASE_URL is still the local default sqlite:///./workout.db, redirect to
    ephemeral /tmp/workout.db (note: durable persistence requires PostgreSQL).
    """
    if os.environ.get("VERCEL") and url == "sqlite:///./workout.db":
        return "sqlite:////tmp/workout.db"
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    return url


def create_db_engine(database_url: str | None = None):
    raw_url = database_url or get_settings().database_url
    url = normalize_database_url(raw_url)
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=connect_args, pool_pre_ping=True)


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db(target_engine=None) -> None:
    """Create all tables if they do not exist."""
    from backend import models  # noqa: F401

    Base.metadata.create_all(bind=target_engine or engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
