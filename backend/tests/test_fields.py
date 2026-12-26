import pytest

FIELD = {
    "name": "North plot",
    "length_m": 120,
    "breadth_m": 80,  # 0.96 ha
    "soil_type": "alluvial",
    "nitrogen": 90,
    "phosphorus": 42,
    "potassium": 43,
    "ph": 6.5,
    "temperature": 25,
    "humidity": 80,
    "rainfall": 200,
}


def login_as(client, name):
    """Sign up (and so log in) as a new farmer called `name`."""
    client.cookies.clear()
    client.post("/auth/signup", json={"full_name": name, "password": "strongpass1"})


@pytest.fixture
def farmer(client):
    login_as(client, "a@example.com")
    return client


def test_create_field_calculates_area(farmer):
    res = farmer.post("/fields", json=FIELD)
    assert res.status_code == 201
    body = res.json()
    assert body["area_hectares"] == pytest.approx(0.96)
    assert body["soil_type"] == "alluvial"
    assert body["crop"] is None  # empty field
    assert "boundary" not in body


def test_field_already_sown(farmer):
    res = farmer.post("/fields", json={**FIELD, "crop": " Rice "})
    assert res.status_code == 201
    assert res.json()["crop"] == "rice"


def test_unknown_crop_rejected(farmer):
    assert farmer.post("/fields", json={**FIELD, "crop": "tobacco"}).status_code == 422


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


def test_rename_changes_only_the_name(farmer):
    before = farmer.post("/fields", json={**FIELD, "crop": "rice"}).json()
    res = farmer.patch(f"/fields/{before['id']}/name", json={"name": "  River plot "})
    assert res.status_code == 200
    after = farmer.get(f"/fields/{before['id']}").json()
    assert after == {**before, "name": "River plot", "updated_at": after["updated_at"]}


@pytest.mark.parametrize("name", ["", "   ", "x" * 81])
def test_bad_new_name_rejected(farmer, name):
    field_id = farmer.post("/fields", json=FIELD).json()["id"]
    assert farmer.patch(f"/fields/{field_id}/name", json={"name": name}).status_code == 422
    assert farmer.get(f"/fields/{field_id}").json()["name"] == FIELD["name"]


def test_cannot_rename_others_field(client):
    login_as(client, "a@example.com")
    field_id = client.post("/fields", json=FIELD).json()["id"]
    login_as(client, "b@example.com")
    assert client.patch(f"/fields/{field_id}/name", json={"name": "Mine"}).status_code == 404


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
        {"length_m": 0},
        {"breadth_m": -5},
        {"soil_type": "moon dust"},
        {"length_m": 2, "breadth_m": 2},  # 4 m²: too small to be a field
    ],
)
def test_invalid_values_rejected(farmer, change):
    assert farmer.post("/fields", json={**FIELD, **change}).status_code == 422


def test_huge_field_rejected(farmer):
    res = farmer.post("/fields", json={**FIELD, "length_m": 5000, "breadth_m": 5000})  # 2,500 ha
    assert res.status_code == 422


def test_fields_require_login(client):
    assert client.get("/fields").status_code == 401
