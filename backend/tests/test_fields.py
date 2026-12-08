import pytest

# ~1.16 ha square near Nagpur, [lng, lat] order
SQUARE = [[79.0, 21.1], [79.001, 21.1], [79.001, 21.101], [79.0, 21.101], [79.0, 21.1]]

FIELD = {
    "name": "North plot",
    "boundary": {"type": "Polygon", "coordinates": [SQUARE]},
    "nitrogen": 90,
    "phosphorus": 42,
    "potassium": 43,
    "ph": 6.5,
    "temperature": 25,
    "humidity": 80,
    "rainfall": 200,
}


def login_as(client, email):
    client.cookies.clear()
    client.post(
        "/auth/signup", json={"email": email, "full_name": "Test User", "password": "strongpass1"}
    )


@pytest.fixture
def farmer(client):
    login_as(client, "a@example.com")
    return client


def test_create_field_calculates_area_and_center(farmer):
    res = farmer.post("/fields", json=FIELD)
    assert res.status_code == 201
    body = res.json()
    assert body["area_hectares"] == pytest.approx(1.156, abs=0.01)
    assert body["center_lat"] == pytest.approx(21.1005)
    assert body["center_lng"] == pytest.approx(79.0005)


def test_unclosed_ring_is_closed_automatically(farmer):
    open_ring = SQUARE[:-1]
    res = farmer.post("/fields", json={**FIELD, "boundary": {"type": "Polygon", "coordinates": [open_ring]}})
    assert res.status_code == 201
    ring = res.json()["boundary"]["coordinates"][0]
    assert ring[0] == ring[-1]


def test_list_only_returns_my_fields(client):
    login_as(client, "a@example.com")
    client.post("/fields", json=FIELD)
    login_as(client, "b@example.com")
    assert client.get("/fields").json() == []


def test_cannot_read_edit_or_delete_others_field(client):
    login_as(client, "a@example.com")
    field_id = client.post("/fields", json=FIELD).json()["id"]
    login_as(client, "b@example.com")
    assert client.get(f"/fields/{field_id}").status_code == 404
    assert client.put(f"/fields/{field_id}", json=FIELD).status_code == 404
    assert client.delete(f"/fields/{field_id}").status_code == 404


def test_update_and_delete(farmer):
    field_id = farmer.post("/fields", json=FIELD).json()["id"]
    res = farmer.put(f"/fields/{field_id}", json={**FIELD, "name": "South plot", "ph": 7.1})
    assert res.json()["name"] == "South plot"
    assert res.json()["ph"] == 7.1
    assert farmer.delete(f"/fields/{field_id}").status_code == 204
    assert farmer.get(f"/fields/{field_id}").status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"ph": 65},  # typo for 6.5
        {"humidity": 120},
        {"nitrogen": -1},
        {"name": "   "},
        {"boundary": {"type": "Polygon", "coordinates": [[[79.0, 21.1], [79.001, 21.1], [79.0, 21.1]]]}},
        {"boundary": {"type": "Polygon", "coordinates": [[[200, 21.1], [79.001, 21.1], [79.0, 21.101], [200, 21.1]]]}},
    ],
)
def test_invalid_values_rejected(farmer, change):
    assert farmer.post("/fields", json={**FIELD, **change}).status_code == 422


def test_huge_field_rejected(farmer):
    huge = [[78, 21], [80, 21], [80, 23], [78, 23], [78, 21]]
    res = farmer.post("/fields", json={**FIELD, "boundary": {"type": "Polygon", "coordinates": [huge]}})
    assert res.status_code == 422


def test_fields_require_login(client):
    assert client.get("/fields").status_code == 401
