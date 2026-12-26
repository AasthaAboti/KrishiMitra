from datetime import date, timedelta

import pytest

from app.weather import client as weather_client
from app.weather.alerts import find_events
from tests.test_fields import login_as
from tests.test_weather import NASHIK, fake_forecast


@pytest.fixture
def sky(monkeypatch):
    """A fake forecast the test can change. Starts calm (no storm)."""
    state = {"data": calm()}
    monkeypatch.setattr(weather_client, "forecast", lambda lat, lng: state["data"])
    return state


def calm():
    data = fake_forecast()
    data["daily"]["weather_code"] = [0] * 7
    return data


def with_values(key, values, first_day=0):
    data = calm()
    data["daily"][key][: len(values)] = values
    if first_day:  # move the whole forecast forward, as if days have passed
        start = date(2026, 12, 23) + timedelta(days=first_day)
        data["daily"]["time"] = [(start + timedelta(days=i)).isoformat() for i in range(7)]
        data["current"]["time"] = f"{start}T08:00"
    return data


def farmer(client, name="Ravi Kumar"):
    login_as(client, name)
    client.put("/weather/location", json=NASHIK)


def get(client):
    return client.get("/alerts").json()


def test_requires_login(client):
    assert client.get("/alerts").status_code == 401
    assert client.post("/alerts/read").status_code == 401


def test_no_place_and_calm_week(client, sky):
    login_as(client, "Ravi Kumar")
    assert get(client) == {"location": None, "unread": 0, "alerts": []}
    client.put("/weather/location", json=NASHIK)
    assert get(client)["alerts"] == []


def test_alert_wording_and_no_duplicates(client, sky):
    farmer(client)
    sky["data"] = with_values("temperature_2m_min", [10, 3, 2, 10])
    get(client)
    body = get(client)
    assert body["unread"] == 1
    (a,) = body["alerts"]  # two frosty nights in a row = one alert, and asking twice adds nothing
    assert (a["title"], a["detail"], a["level"]) == ("Frost risk tomorrow to Friday", "Down to 2°C at night", "warning")


def test_read_stays_read_as_days_pass(client, sky):
    farmer(client)
    sky["data"] = with_values("temperature_2m_max", [30, 41, 42, 41])
    get(client)
    assert client.post("/alerts/read").status_code == 204
    sky["data"] = with_values("temperature_2m_max", [42, 41, 41], first_day=2)  # same heat wave, two days later
    body = get(client)
    assert body["unread"] == 0
    assert body["alerts"][0]["title"] == "Extreme heat today to Sunday"


def test_getting_worse_alerts_again(client, sky):
    farmer(client)
    sky["data"] = with_values("precipitation_sum", [0, 60])
    get(client)
    client.post("/alerts/read")
    sky["data"] = with_values("precipitation_sum", [0, 130])
    body = get(client)
    assert (body["unread"], body["alerts"][0]["level"]) == (1, "severe")


def test_alert_removed_when_danger_passes(client, sky):
    farmer(client)
    sky["data"] = with_values("wind_speed_10m_max", [50])
    assert len(get(client)["alerts"]) == 1
    sky["data"] = calm()
    assert get(client)["alerts"] == []


def test_saved_alerts_shown_when_service_is_down(client, sky, monkeypatch):
    farmer(client)
    far = date.today() - date(2026, 12, 23)  # the frost must still be ahead of the real today
    sky["data"] = with_values("temperature_2m_min", [10, 10, 1], first_day=far.days)
    assert len(get(client)["alerts"]) == 1

    def down(*_):
        raise weather_client.WeatherUnavailable("timeout")

    monkeypatch.setattr(weather_client, "forecast", down)
    assert len(get(client)["alerts"]) == 1


def test_new_place_clears_and_farmers_are_separate(client, sky, db):
    from app.models import WeatherAlert
    farmer(client)
    sky["data"] = with_values("temperature_2m_min", [1])
    get(client)
    farmer(client, "Sita Devi")
    get(client)
    client.post("/alerts/read")  # only Sita's
    assert sorted(a.read_at is None for a in db.query(WeatherAlert)) == [False, True]
    db.rollback()
    client.put("/weather/location", json={**NASHIK, "latitude": 10})
    assert db.query(WeatherAlert).count() == 1


def test_missing_temperature_is_not_frost(client, sky):
    farmer(client)
    sky["data"] = with_values("temperature_2m_min", [16, 16, 16, 16, 16, 16, None])
    assert get(client)["alerts"] == []


def test_separate_events_and_storm():
    base = {"rain_mm": 0, "temp_max": 30, "temp_min": 16, "wind_max": 5, "kind": "clear"}
    days = [{**base, "date": date(2026, 6, 1) + timedelta(days=i)} for i in range(5)]
    days[0]["temp_max"] = days[3]["temp_max"] = 41
    days[2]["kind"] = "storm"
    assert [e["kind"] for e in find_events(days)] == ["heat", "storm", "heat"]


def test_snow_is_not_called_rain():
    day = {"date": date(2026, 12, 26), "rain_mm": 95, "temp_max": 5, "temp_min": 5, "wind_max": 5, "kind": "snow"}
    assert [(e["kind"], e["level"]) for e in find_events([day])] == [("snow", "severe")]
