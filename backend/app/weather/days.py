"""Turns Open-Meteo's daily lists into one tidy object per day (used by the forecast and the alerts)."""

from datetime import date, datetime

from pydantic import BaseModel

from app.weather.tips import day_name, describe


class Day(BaseModel):
    date: date
    name: str  # Today, Tomorrow, Friday…
    kind: str
    label: str
    temp_max: float
    temp_min: float
    rain_mm: float
    rain_chance: int  # %
    wind_max: float  # km/h


def read_days(data: dict) -> tuple[date, list[Day]]:
    today = datetime.fromisoformat(data["current"]["time"]).date()  # today where the farm is (Indian time)
    d = data["daily"]
    days = []
    for i, day in enumerate(d["time"]):
        if d["temperature_2m_max"][i] is None or d["temperature_2m_min"][i] is None:
            continue  # no forecast for that day; don't treat "missing" as 0°C
        dt = date.fromisoformat(day)
        kind, label = describe(d["weather_code"][i])
        days.append(Day(
            date=dt, name=day_name(dt, today), kind=kind, label=label,
            temp_max=d["temperature_2m_max"][i], temp_min=d["temperature_2m_min"][i],
            rain_mm=d["precipitation_sum"][i] or 0, rain_chance=d["precipitation_probability_max"][i] or 0,
            wind_max=d["wind_speed_10m_max"][i] or 0,
        ))
    return today, days
