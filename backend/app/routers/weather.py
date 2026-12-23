from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models import User
from app.weather import client
from app.weather.tips import day_name, describe, farm_tips

router = APIRouter(prefix="/weather", tags=["weather"])

UNAVAILABLE = "The weather service isn't responding right now. Please try again in a few minutes."


class Place(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class Now(BaseModel):
    temperature: float  # °C
    humidity: float  # %
    rain_mm: float
    wind_kmh: float
    kind: str  # icon: clear, partly-cloudy, cloudy, fog, drizzle, rain, snow, storm
    label: str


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


class Tip(BaseModel):
    kind: str  # rain, warning, wind, dry, good
    text: str


class WeatherOut(BaseModel):
    location: Place | None  # None until the farmer picks their place
    now: Now | None = None
    days: list[Day] = []
    tips: list[Tip] = []


@router.get("/places", response_model=list[Place])
def places(q: str = Query(min_length=2, max_length=80), _: User = Depends(get_current_user)):
    """Search villages, towns and cities in India by name."""
    try:
        return client.search_places(q)
    except client.WeatherUnavailable:
        raise HTTPException(502, UNAVAILABLE)


@router.put("/location", response_model=Place)
def set_location(place: Place, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.location_name, user.latitude, user.longitude = place.name, place.latitude, place.longitude
    db.commit()
    return place


@router.get("", response_model=WeatherOut)
def weather(user: User = Depends(get_current_user)):
    """Weather now, the next 7 days, and farm tips for the farmer's place."""
    if user.latitude is None or user.longitude is None:
        return WeatherOut(location=None)
    try:
        data = client.forecast(user.latitude, user.longitude)
    except client.WeatherUnavailable:
        raise HTTPException(502, UNAVAILABLE)

    cur = data["current"]
    kind, label = describe(cur["weather_code"])
    now = Now(temperature=cur["temperature_2m"], humidity=cur["relative_humidity_2m"],
              rain_mm=cur["precipitation"], wind_kmh=cur["wind_speed_10m"], kind=kind, label=label)

    today = datetime.fromisoformat(cur["time"]).date()  # today where the farm is (Indian time)
    d = data["daily"]
    days = []
    for i, day in enumerate(d["time"]):
        dt = date.fromisoformat(day)
        kind, label = describe(d["weather_code"][i])
        days.append(Day(
            date=dt, name=day_name(dt, today), kind=kind, label=label,
            temp_max=d["temperature_2m_max"][i] or 0, temp_min=d["temperature_2m_min"][i] or 0,
            rain_mm=d["precipitation_sum"][i] or 0, rain_chance=d["precipitation_probability_max"][i] or 0,
            wind_max=d["wind_speed_10m_max"][i] or 0,
        ))
    tips = farm_tips([x.model_dump() for x in days], today)
    location = Place(name=user.location_name, latitude=user.latitude, longitude=user.longitude)
    return WeatherOut(location=location, now=now, days=days, tips=tips)
