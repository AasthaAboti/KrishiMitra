"""Finance tests: seasons, expense/income entries, totals and season-to-season change."""

from tests.test_fields import FIELD, login_as

SEASON = {"season_type": "kharif", "year": 2025, "crop": "Rice", "start_date": "2025-06-20"}


def expense(category="seed", amount=5000, day="2025-06-21"):
    return {"kind": "expense", "category": category, "amount": amount, "entry_date": day}


def sale(amount=60000, qty=25.0, day="2025-11-10"):
    return {"kind": "income", "category": "crop_sale", "amount": amount, "entry_date": day,
            "quantity_quintals": qty}


def new_season(client, **overrides):
    r = client.post("/seasons", json={**SEASON, **overrides})
    assert r.status_code == 201, r.text
    return r.json()


def test_needs_login(client):
    assert client.get("/seasons").status_code == 401
    assert client.get("/finance/summary").status_code == 401


def test_create_season_linked_to_field_uses_field_area(client):
    login_as(client, "a@example.com")
    field = client.post("/fields", json=FIELD).json()
    s = new_season(client, field_id=field["id"])
    assert s["label"] == "Kharif 2025 · Rice"
    assert s["field_name"] == "North plot"
    assert s["area_hectares"] == field["area_hectares"]
    assert s["totals"] == {"expense": 0, "income": 0, "profit": 0, "profit_per_ha": 0}


def test_entries_update_totals_and_breakdown(client):
    login_as(client, "a@example.com")
    s = new_season(client, area_hectares=2)
    url = f"/seasons/{s['id']}/entries"
    client.post(url, json=expense("seed", 5000))
    client.post(url, json=expense("fertiliser", 8000))
    client.post(url, json=expense("fertiliser", 2000))
    d = client.post(url, json=sale(60000, 25)).json()

    assert d["totals"] == {"expense": 15000, "income": 60000, "profit": 45000, "profit_per_ha": 22500}
    assert d["expense_by_category"] == {"seed": 5000, "fertiliser": 10000}
    assert d["income_by_category"] == {"crop_sale": 60000}
    assert d["quintals_sold"] == 25 and d["avg_sale_price"] == 2400

    # Edit then delete an entry; totals follow.
    seed_id = d["entries"][0]["id"]
    d = client.put(f"{url}/{seed_id}", json=expense("seed", 7000)).json()
    assert d["totals"]["expense"] == 17000
    d = client.delete(f"{url}/{seed_id}").json()
    assert d["totals"]["expense"] == 10000 and len(d["entries"]) == 3


def test_loss_is_negative_profit(client):
    login_as(client, "a@example.com")
    s = new_season(client)
    d = client.post(f"/seasons/{s['id']}/entries", json=expense("labour", 9000)).json()
    assert d["totals"]["profit"] == -9000
    assert d["totals"]["profit_per_ha"] is None  # no area given


def test_entry_validation(client):
    login_as(client, "a@example.com")
    url = f"/seasons/{new_season(client)['id']}/entries"
    assert client.post(url, json=expense(amount=0)).status_code == 422
    assert client.post(url, json=expense(amount=20_000_000)).status_code == 422
    assert client.post(url, json=expense(category="crop_sale")).status_code == 422  # income category
    assert client.post(url, json={**expense(), "quantity_quintals": 5}).status_code == 422
    assert client.post(url, json={**sale(), "category": "fertiliser"}).status_code == 422


def test_summary_compares_with_previous_season(client):
    login_as(client, "a@example.com")
    # Created out of order on purpose: the summary sorts by start date.
    rabi = new_season(client, season_type="rabi", year=2025, crop="wheat", start_date="2025-11-15")
    kharif = new_season(client)
    client.post(f"/seasons/{kharif['id']}/entries", json=expense(amount=20000))
    client.post(f"/seasons/{kharif['id']}/entries", json=sale(50000))   # profit 30000
    client.post(f"/seasons/{rabi['id']}/entries", json=expense(amount=15000, day="2025-11-16"))
    client.post(f"/seasons/{rabi['id']}/entries", json=sale(54000, day="2026-03-30"))  # profit 39000

    data = client.get("/finance/summary").json()
    assert [s["label"] for s in data["seasons"]] == ["Kharif 2025 · Rice", "Rabi 2025 · Wheat"]
    assert data["seasons"][0]["change"] is None
    assert data["seasons"][1]["change"] == {"compared_to": "Kharif 2025 · Rice",
                                            "profit_change": 9000, "profit_change_pct": 30.0}
    assert data["all_time"]["profit"] == 69000


def test_change_pct_is_none_when_previous_profit_was_zero(client):
    login_as(client, "a@example.com")
    first = new_season(client)
    client.post(f"/seasons/{first['id']}/entries", json=sale(5000))
    client.post(f"/seasons/{first['id']}/entries", json=expense(amount=5000))  # profit 0
    second = new_season(client, season_type="rabi", start_date="2025-11-15")
    client.post(f"/seasons/{second['id']}/entries", json=sale(1000))
    change = client.get("/finance/summary").json()["seasons"][1]["change"]
    assert change["profit_change"] == 1000 and change["profit_change_pct"] is None


def test_in_progress_seasons_are_not_compared(client):
    login_as(client, "a@example.com")
    done = new_season(client)
    client.post(f"/seasons/{done['id']}/entries", json=sale(50000))
    growing = new_season(client, season_type="rabi", start_date="2025-11-15")
    client.post(f"/seasons/{growing['id']}/entries", json=expense(amount=9000, day="2025-11-16"))
    later = new_season(client, season_type="zaid", year=2026, start_date="2026-03-20")
    client.post(f"/seasons/{later['id']}/entries", json=sale(20000, day="2026-06-01"))

    rows = client.get("/finance/summary").json()["seasons"]
    assert [r["in_progress"] for r in rows] == [False, True, False]
    assert rows[1]["change"] is None
    # The zaid season is compared with the last finished one (kharif), skipping rabi.
    assert rows[2]["change"]["compared_to"] == "Kharif 2025 · Rice"


def test_other_users_cannot_see_or_touch_seasons(client):
    login_as(client, "a@example.com")
    s = new_season(client)
    entry = client.post(f"/seasons/{s['id']}/entries", json=expense()).json()["entries"][0]
    login_as(client, "b@example.com")
    assert client.get("/seasons").json() == []
    assert client.get(f"/seasons/{s['id']}").status_code == 404
    assert client.post(f"/seasons/{s['id']}/entries", json=expense()).status_code == 404
    assert client.delete(f"/seasons/{s['id']}/entries/{entry['id']}").status_code == 404
    assert client.delete(f"/seasons/{s['id']}").status_code == 404
    # and can't link someone else's field
    login_as(client, "a@example.com")
    client.cookies.clear()
    client.post("/auth/login", data={"username": "a@example.com", "password": "strongpass1"})
    field = client.post("/fields", json=FIELD).json()
    login_as(client, "b@example.com")
    client.cookies.clear()
    client.post("/auth/login", data={"username": "b@example.com", "password": "strongpass1"})
    assert client.post("/seasons", json={**SEASON, "field_id": field["id"]}).status_code == 404


def test_entry_from_another_season_is_not_found(client):
    login_as(client, "a@example.com")
    a = new_season(client)
    b = new_season(client, season_type="rabi", start_date="2025-11-15")
    entry = client.post(f"/seasons/{a['id']}/entries", json=expense()).json()["entries"][0]
    assert client.delete(f"/seasons/{b['id']}/entries/{entry['id']}").status_code == 404


def test_deleting_season_removes_entries_and_deleting_field_keeps_season(client):
    login_as(client, "a@example.com")
    field = client.post("/fields", json=FIELD).json()
    s = new_season(client, field_id=field["id"])
    client.post(f"/seasons/{s['id']}/entries", json=expense())
    client.delete(f"/fields/{field['id']}")
    kept = client.get(f"/seasons/{s['id']}").json()
    assert kept["field_id"] is None and kept["totals"]["expense"] == 5000
    assert client.delete(f"/seasons/{s['id']}").status_code == 204
    assert client.get("/seasons").json() == []
