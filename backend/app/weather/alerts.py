"""Finds dangerous weather in the forecast and keeps each farmer's alerts up to date."""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Callable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User, WeatherAlert
from app.weather.tips import day_name


@dataclass(frozen=True)
class Rule:
    measure: str  # which forecast number to look at
    warning: float
    severe: float
    title: str
    unit: str
    advice: str
    low_is_bad: bool = False  # frost: the colder, the worse

    def level(self, value: float) -> str | None:
        sign = -1 if self.low_is_bad else 1
        if value * sign >= self.severe * sign:
            return "severe"
        return "warning" if value * sign >= self.warning * sign else None

    @property
    def worst(self) -> Callable:
        return min if self.low_is_bad else max


RULES = {
    "heavy-rain": Rule("rain_mm", 50, 115, "Heavy rain", " mm in a day",
                       "Clear field drains, don't spray or add fertiliser, and move harvested crop under cover."),
    # Snow is forecast as melted water: 20 mm of water is roughly 20 cm of snow.
    "snow": Rule("rain_mm", 20, 50, "Heavy snow", " mm of melted snow in a day",
                 "Clear snow from sheds, nets and young trees, and store fodder and water for animals."),
    "heat": Rule("temp_max", 40, 45, "Extreme heat", "°C",
                 "Water early morning or evening, avoid field work at midday, and give animals shade and water."),
    "frost": Rule("temp_min", 4, 0, "Frost risk", "°C at night",
                  "Give a light irrigation in the evening and cover nursery beds and young plants.", low_is_bad=True),
    "wind": Rule("wind_max", 40, 62, "Strong wind", " km/h",
                 "Don't spray, support tall crops like banana and sugarcane, and tie down sheets and nets."),
}
STORM_TITLE = "Thunderstorm"
STORM_ADVICE = "Stay out of open fields and away from trees during lightning, and keep animals indoors."


def find_events(days: list[dict]) -> list[dict]:
    """Dangerous days in the forecast. Days in a row become one event, so a 4-day heat wave is one alert."""
    events: list[dict] = []

    def add(kind: str, day: date, level: str, value: float, worst: Callable):
        last = next((e for e in reversed(events) if e["kind"] == kind), None)
        if last and last["end_date"] + timedelta(days=1) == day:
            last["end_date"] = day
            last["value"] = worst(last["value"], value)
            last["level"] = "severe" if "severe" in (level, last["level"]) else "warning"
        else:
            events.append({"kind": kind, "level": level, "start_date": day, "end_date": day, "value": value})

    for d in days:
        for kind, rule in RULES.items():
            if kind == ("heavy-rain" if d["kind"] == "snow" else "snow"):
                continue  # the day is either rainy or snowy, not both
            level = rule.level(d[rule.measure])
            if level:
                add(kind, d["date"], level, d[rule.measure], rule.worst)
        if d["kind"] == "storm":
            add("storm", d["date"], "warning", d["rain_mm"], max)
    return events


def sync_alerts(db: Session, user: User, days: list[dict]) -> None:
    """Make the saved alerts match the newest forecast, without alerting twice for the same event."""
    if not days:
        return
    # Lock this farmer's row, so two pages loading together can't save the same alert twice.
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    saved = list(db.scalars(select(WeatherAlert).where(
        WeatherAlert.user_id == user.id, WeatherAlert.end_date >= days[0]["date"])))

    for event in find_events(days):
        # Same event if the dates overlap: forecasts shift by a day, and heat waves get longer.
        same = next((a for a in saved if a.kind == event["kind"]
                     and a.start_date <= event["end_date"] and a.end_date >= event["start_date"]), None)
        if same is None:
            db.add(WeatherAlert(user_id=user.id, **event))
            continue
        saved.remove(same)
        if event["level"] == "severe" and same.level != "severe":
            same.read_at = None  # it got worse: show it as new again
        for key, value in event.items():
            setattr(same, key, value)

    for gone in saved:  # no longer in the forecast
        db.delete(gone)
    db.commit()


def describe_alert(a: WeatherAlert, today: date) -> dict:
    """The alert in plain words."""
    def name(d: date) -> str:
        n = day_name(d, today)
        return n.lower() if n in ("Today", "Tomorrow") else n

    start = max(a.start_date, today)
    if start == a.end_date:
        when = name(start) if name(start) in ("today", "tomorrow") else f"on {name(start)}"
    else:
        when = f"{name(start)} to {name(a.end_date)}"
    if a.kind == "storm":
        return {"title": f"{STORM_TITLE} {when}", "detail": None, "advice": STORM_ADVICE}
    rule = RULES[a.kind]
    return {"title": f"{rule.title} {when}", "advice": rule.advice,
            "detail": f"{'Down to' if rule.low_is_bad else 'Up to'} {round(a.value)}{rule.unit}"}
