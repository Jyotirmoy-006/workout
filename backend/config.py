"""Application settings loaded from environment variables with zero-cost defaults."""

from functools import lru_cache
from typing import Literal
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "MattePosture 12:30 API"
    database_url: str = "sqlite:///./workout.db"

    # Free-tier LLM adapters (optional; falls back to deterministic rules when unset)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    groq_api_key: str = ""
    groq_model: str = "llama-3.1-8b-instant"
    llm_provider: Literal["auto", "gemini", "groq", "none"] = "auto"
    llm_timeout_seconds: float = 8.0

    # Open-Meteo (free, keyless weather API; no fixed city/coordinates by default)
    # 16.0 C is the intentional indoor winter-chill threshold aligned with .env.example
    # (temperatures <= 16.0 C trigger automatic spinal/joint warm-up extension).
    enable_weather_hook: bool = True
    default_latitude: float | None = None
    default_longitude: float | None = None
    cold_temp_threshold_c: float = 16.0
    weather_timeout_seconds: float = 4.0

    # Workout safety & schedule constraints
    max_workout_minutes: int = 40
    min_workout_minutes: int = 30
    max_carry_forward_moves: int = 2

    @field_validator("llm_provider", mode="before")
    @classmethod
    def normalize_llm_provider(cls, value: str | None) -> str:
        if not value:
            return "auto"
        normalized = str(value).strip().lower()
        aliases = {"gemini_flash": "gemini", "off": "none", "disabled": "none"}
        return aliases.get(normalized, normalized)


@lru_cache
def get_settings() -> Settings:
    return Settings()
