"""Talks to Open-Meteo. Forecasts are cached for 30 minutes per place, so pages load fast
and we stay well inside Open-Meteo's free limits."""

import time

import httpx

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_SECONDS = 30 * 60

_cache: dict[tuple[float, float], tuple[float, dict]] = {}


class WeatherUnavailable(Exception):
    """Open-Meteo didn't answer, or answered with an error."""


def _get(url: str, params: dict) -> dict:
    try:
        res = httpx.get(url, params=params, timeout=10)
        res.raise_for_status()
        return res.json()
    except (httpx.HTTPError, ValueError) as e:
        raise WeatherUnavailable(str(e)) from e


def search_places(query: str) -> list[dict]:
    """Villages, towns and cities in India matching the name."""
    data = _get(GEOCODE_URL, {"name": query, "count": 8, "countryCode": "IN", "language": "en", "format": "json"})
    places = []
    for r in data.get("results") or []:
        # "Nashik, Maharashtra" (or "Ozar, Nashik, Maharashtra" for a village in a district).
        parts = [r["name"]] + [r[k] for k in ("admin2", "admin1") if r.get(k) and r.get(k) != r["name"]]
        places.append({"name": ", ".join(dict.fromkeys(parts)), "latitude": r["latitude"], "longitude": r["longitude"]})
    return places


def forecast(lat: float, lng: float) -> dict:
    """Weather now plus the next 7 days, in Indian time."""
    key = (round(lat, 2), round(lng, 2))  # ~1 km: nearby farms share one cached forecast
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    data = _get(FORECAST_URL, {
        "latitude": lat,
        "longitude": lng,
        "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,"
                 "precipitation_probability_max,wind_speed_10m_max",
        "timezone": "Asia/Kolkata",
        "forecast_days": 7,
    })
    _cache[key] = (time.monotonic(), data)
    return data
