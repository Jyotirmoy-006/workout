"""Optional zero-key Open-Meteo weather hook for cold-weather warm-up scaling."""

import httpx

from backend.config import get_settings
from backend.schemas import WeatherSnapshot

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


async def fetch_weather_snapshot(
    latitude: float | None = None,
    longitude: float | None = None,
    ambient_temp_override_c: float | None = None,
    use_default_coords: bool = False,
    cold_threshold_override_c: float | None = None,
) -> WeatherSnapshot:
    """Fetch current ambient temperature via Open-Meteo (no API key) or use safe fallback.

    Threshold note: settings.cold_temp_threshold_c defaults to 16.0 C (aligned with
    .env.example). Indoor temperatures <= threshold trigger automatic spinal/joint warm-up
    extension; 18.0 C is treated as mild indoor ambient unless COLD_TEMP_THRESHOLD_C is raised.
    """
    settings = get_settings()
    threshold_c = (
        cold_threshold_override_c
        if cold_threshold_override_c is not None
        else settings.cold_temp_threshold_c
    )

    if ambient_temp_override_c is not None:
        is_cold = ambient_temp_override_c <= threshold_c
        return WeatherSnapshot(
            temp_c=ambient_temp_override_c,
            cold_warmup_applied=is_cold,
            source="feedback_override",
            note=(
                f"Recorded {ambient_temp_override_c:.1f} C <= {threshold_c:.1f} C: "
                "cold-weather joint warm-up scaling triggered."
                if is_cold
                else f"Recorded {ambient_temp_override_c:.1f} C: normal winter indoor warm-up."
            ),
        )

    resolved_lat = latitude if latitude is not None else (settings.default_latitude if use_default_coords else None)
    resolved_lon = longitude if longitude is not None else (settings.default_longitude if use_default_coords else None)

    if not settings.enable_weather_hook or resolved_lat is None or resolved_lon is None:
        return WeatherSnapshot(
            temp_c=None,
            cold_warmup_applied=False,
            source="offline_default",
            note="Weather hook skipped or offline; using standard winter indoor baseline.",
        )

    params = {
        "latitude": resolved_lat,
        "longitude": resolved_lon,
        "current": "temperature_2m",
    }
    try:
        async with httpx.AsyncClient(timeout=settings.weather_timeout_seconds) as client:
            resp = await client.get(OPEN_METEO_URL, params=params)
            resp.raise_for_status()
            payload = resp.json()
            temp_c = float(payload["current"]["temperature_2m"])
            is_cold = temp_c <= threshold_c
            return WeatherSnapshot(
                temp_c=temp_c,
                cold_warmup_applied=is_cold,
                source="open_meteo",
                note=(
                    f"Open-Meteo {temp_c:.1f} C <= {threshold_c:.1f} C: "
                    "extending spinal & joint warm-up."
                    if is_cold
                    else f"Open-Meteo {temp_c:.1f} C: mild ambient temperature."
                ),
            )
    except Exception:
        return WeatherSnapshot(
            temp_c=None,
            cold_warmup_applied=False,
            source="offline_default",
            note="Open-Meteo unreachable or timed out; offline fallback applied.",
        )
