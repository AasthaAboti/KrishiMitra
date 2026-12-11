"""Dashboard summary: fields with shapes, latest season per field, crop prices, totals."""

from tests.test_fields import FIELD, login_as
from tests.test_market import ingest, rec  # noqa: F401  (ingest is a fixture)


def test_needs_login(client):
    assert client.get("/dashboard").status_code == 401


def test_empty_dashboard(client):
    login_as(client, "a@example.com")
    d = client.get("/dashboard").json()
    assert d["fields"] == [] and d["field_count"] == 0 and d["total_area_ha"] == 0
    assert d["money"]["profit"] == 0 and d["seasons"] == []


def test_dashboard_combines_fields_seasons_and_prices(client, ingest):
    # Two days of paddy prices: median 2400 then 2500 (+4.2%).
    ingest([rec(commodity="Paddy(Common)", modal="2400", day="08/12/2026", market=m) for m in "ABC"]
           + [rec(commodity="Paddy(Common)", modal="2500", day="09/12/2026", market=m) for m in "ABC"])
    login_as(client, "a@example.com")
    field = client.post("/fields", json=FIELD).json()
    client.put(f"/fields/{field['id']}/crop", json={"crop": "rice"})
    client.post("/fields", json={**FIELD, "name": "South plot"})  # no crop, no season

    s = client.post("/seasons", json={"season_type": "kharif", "year": 2026, "crop": "rice",
                                      "field_id": field["id"], "start_date": "2026-06-20"}).json()
    client.post(f"/seasons/{s['id']}/entries", json={"kind": "expense", "category": "seed",
                                                      "amount": 3000, "entry_date": "2026-06-21"})
    client.post(f"/seasons/{s['id']}/entries", json={"kind": "income", "category": "crop_sale",
                                                      "amount": 10000, "entry_date": "2026-11-01"})

    d = client.get("/dashboard").json()
    assert d["field_count"] == 2
    assert d["total_area_ha"] == round(field["area_hectares"] * 2, 3)
    assert d["money"] == {"expense": 3000, "income": 10000, "profit": 7000, "profit_per_ha": None}
    assert d["seasons"] == [{"id": s["id"], "label": "Kharif 2026 · Rice", "profit": 7000,
                             "in_progress": False}]

    north, south = d["fields"]
    assert (north["length_m"], north["breadth_m"]) == (120, 80)  # the 3D view draws this size
    assert north["latest_season"]["label"] == "Kharif 2026 · Rice"
    assert north["price"] == {"commodity": "Paddy(Common)", "date": "2026-12-09", "median_modal": 2500,
                              "mandis": 3, "previous_date": "2026-12-08", "change_pct": 4.2}
    assert south["latest_season"] is None and south["price"] is None


def test_dashboard_only_shows_own_data(client):
    login_as(client, "a@example.com")
    client.post("/fields", json=FIELD)
    login_as(client, "b@example.com")
    assert client.get("/dashboard").json()["field_count"] == 0
