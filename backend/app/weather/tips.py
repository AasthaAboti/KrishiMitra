"""Turns Open-Meteo numbers into plain words: what the sky is doing, and what it means for farm work."""

from datetime import date

# WMO weather codes (what Open-Meteo sends) grouped into simple kinds the app has an icon for.
_KINDS = [
    ({0}, "clear", "Clear sky"),
    ({1, 2}, "partly-cloudy", "Partly cloudy"),
    ({3}, "cloudy", "Cloudy"),
    ({45, 48}, "fog", "Fog"),
    ({51, 53, 55, 56, 57}, "drizzle", "Drizzle"),
    ({61, 63, 65, 66, 67, 80, 81, 82}, "rain", "Rain"),
    ({71, 73, 75, 77, 85, 86}, "snow", "Snow"),
    ({95, 96, 99}, "storm", "Thunderstorm"),
]


def describe(code: int | None) -> tuple[str, str]:
    """(icon kind, label) for a weather code."""
    for codes, kind, label in _KINDS:
        if code in codes:
            return kind, label
    return "cloudy", "Cloudy"


def day_name(d: date, today: date) -> str:
    gap = (d - today).days
    return "Today" if gap == 0 else "Tomorrow" if gap == 1 else d.strftime("%A")


def farm_tips(days: list[dict], today: date) -> list[dict]:
    """Simple rules a farmer can act on. Each tip: kind (for the icon/colour) and text.
    `days` are the forecast days: date, rain_mm, rain_chance, temp_max, temp_min, wind_max."""
    tips: list[dict] = []
    name = lambda d: day_name(d["date"], today)  # noqa: E731

    rainy = [d for d in days if d.get("kind") != "snow"]  # snow isn't rain, though both are counted in mm
    heavy = next((d for d in rainy if d["rain_mm"] >= 50), None)
    if heavy:
        tips.append({"kind": "warning", "text": f"Heavy rain {_when(name(heavy))} "
                     f"({heavy['rain_mm']:.0f} mm): clear field drains so water doesn't stand around the crop."})

    soon = next((d for d in days[:3] if d in rainy and (d["rain_chance"] >= 60 or d["rain_mm"] >= 5)), None)
    if soon:
        tips.append({"kind": "rain", "text": f"Rain likely {_when(name(soon))}: hold off spraying and fertiliser, "
                     "the rain would wash them off. You can skip irrigation."})

    hot = next((d for d in days if d["temp_max"] >= 40), None)
    if hot:
        tips.append({"kind": "warning", "text": f"Very hot {_when(name(hot))} ({hot['temp_max']:.0f}°C): water early "
                     "morning or evening, and give animals shade and water."})

    cold = next((d for d in days if d["temp_min"] <= 4), None)
    if cold:
        night = "tonight" if name(cold) == "Today" else f"{_when(name(cold))} night"
        tips.append({"kind": "warning", "text": f"Frost risk {night} ({round(cold['temp_min'])}°C): a light "
                     "irrigation in the evening helps protect the crop."})

    windy = next((d for d in days[:3] if d["wind_max"] >= 40), None)
    if windy:
        tips.append({"kind": "wind", "text": f"Strong wind {_when(name(windy))} ({windy['wind_max']:.0f} km/h): don't "
                     "spray, and support tall crops like sugarcane or banana."})

    if sum(d["rain_mm"] for d in days) < 2:
        tips.append({"kind": "dry", "text": "No rain expected this week: plan your irrigation."})

    spray = next((d for d in days[:4] if d["rain_chance"] < 20 and d["wind_max"] < 15), None)
    if spray and not soon:
        tips.append({"kind": "good", "text": f"Good day to spray: {_when(name(spray)).removeprefix('on ')} "
                     "(dry and calm)."})

    return tips


def _when(day: str) -> str:
    return day.lower() if day in ("Today", "Tomorrow") else f"on {day}"
