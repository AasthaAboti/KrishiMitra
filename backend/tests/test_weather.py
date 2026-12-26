from datetime import date

import pytest

from app.weather import client as weather_client
from app.weather.tips import farm_tips
from tests.test_fields import login_as

NASHIK = {"name": "Nashik, Maharashtra", "latitude": 19.997, "longitude": 73.791}


def fake_forecast(rain=(0, 0, 0, 0, 0, 0, 0), chance=(0, 0, 0, 0, 0, 0, 0), tmax=30, tmin=16, wind=8):
    days = [f"2026-12-{23 + i}" for i in range(7)]
    return {
        "current": {"time": "2026-12-23T18:00", "temperature_2m": 25.3, "relative_humidity_2m": 38,
                    "precipitation": 0.0, "weather_code": 0, "wind_speed_10m": 5.8},
        "daily": {"time": days, "weather_code": [0, 3, 61, 0, 0, 2, 95],
                  "temperature_2m_max": [tmax] * 7, "temperature_2m_min": [tmin] * 7,
                  "precipitation_sum": list(rain), "precipitation_probability_max": list(chance),
                  "wind_speed_10m_max": [wind] * 7},
    }


@pytest.fixture
def open_meteo(monkeypatch):
    """Stand-in for Open-Meteo, so tests don't need the internet."""
    calls = {"forecast": fake_forecast()}
    monkeypatch.setattr(weather_client, "search_places", lambda q: [NASHIK] if "nash" in q.lower() else [])
    monkeypatch.setattr(weather_client, "forecast", lambda lat, lng: calls["forecast"])
    return calls


def test_weather_requires_login(client):
    assert client.get("/weather").status_code == 401
    assert client.get("/weather/places?q=Nashik").status_code == 401


def test_no_location_yet(client, open_meteo):
    login_as(client, "Ravi Kumar")
    assert client.get("/weather").json() == {"location": None, "now": None, "days": [], "tips": []}


def test_search_and_save_place_then_forecast(client, open_meteo):
    login_as(client, "Ravi Kumar")
    found = client.get("/weather/places", params={"q": "nashik"}).json()
    assert found == [NASHIK]
    assert client.put("/weather/location", json=found[0]).status_code == 200

    body = client.get("/weather").json()
    assert body["location"]["name"] == "Nashik, Maharashtra"
    assert body["now"] == {"temperature": 25.3, "humidity": 38, "rain_mm": 0, "wind_kmh": 5.8,
                           "kind": "clear", "label": "Clear sky"}
    assert [d["name"] for d in body["days"][:3]] == ["Today", "Tomorrow", "Friday"]
    assert [d["kind"] for d in body["days"]] == ["clear", "cloudy", "rain", "clear", "clear", "partly-cloudy", "storm"]


def test_location_is_per_farmer(client, open_meteo):
    login_as(client, "Ravi Kumar")
    client.put("/weather/location", json=NASHIK)
    login_as(client, "Sita Devi")
    assert client.get("/weather").json()["location"] is None


def test_bad_location_rejected(client):
    login_as(client, "Ravi Kumar")
    assert client.put("/weather/location", json={**NASHIK, "latitude": 123}).status_code == 422


def test_service_down_gives_clear_error(client, monkeypatch):
    # (`client` is the test browser; the Open-Meteo module is weather_client.)
    def down(*_):
        raise weather_client.WeatherUnavailable("timeout")

    monkeypatch.setattr(weather_client, "forecast", down)
    login_as(client, "Ravi Kumar")
    client.put("/weather/location", json=NASHIK)
    res = client.get("/weather")
    assert res.status_code == 502
    assert "try again" in res.json()["detail"]


# --- Farm tips (plain rules, no network) ---

def days(rain=0, chance=0, tmax=30, tmin=16, wind=8, n=7):
    return [{"date": date(2026, 12, 23 + i), "rain_mm": rain, "rain_chance": chance,
             "temp_max": tmax, "temp_min": tmin, "wind_max": wind} for i in range(n)]


def texts(ds):
    return " | ".join(t["text"] for t in farm_tips(ds, date(2026, 12, 23)))


def test_dry_calm_week():
    t = texts(days())
    assert "No rain expected this week" in t
    assert "Good day to spray: today" in t


def test_rain_tomorrow_says_hold_spraying_and_no_spray_tip():
    ds = days()
    ds[1].update(rain_mm=12, rain_chance=80)
    t = texts(ds)
    assert "Rain likely tomorrow: hold off spraying" in t
    assert "Good day to spray" not in t
    assert "No rain expected" not in t


def test_frost_tonight_wording():
    ds = days()
    ds[0].update(temp_min=-0.3)
    assert "Frost risk tonight (0°C)" in texts(ds)


def test_heavy_rain_heat_frost_wind():
    ds = days()
    ds[4].update(rain_mm=70)   # Sunday
    ds[3].update(temp_max=42)  # Saturday
    ds[5].update(temp_min=3)   # Monday
    ds[2].update(wind_max=45)  # Friday
    t = texts(ds)
    assert "Heavy rain on Sunday (70 mm)" in t
    assert "Very hot on Saturday (42°C)" in t
    assert "Frost risk on Monday night (3°C)" in t
    assert "Strong wind on Friday (45 km/h)" in t
