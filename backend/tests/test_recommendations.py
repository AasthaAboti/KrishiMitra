import pytest

from app.ml.features import MODEL_PATH
from tests.test_fields import FIELD, login_as

pytestmark = pytest.mark.skipif(
    not MODEL_PATH.exists(), reason="Train the model first: python -m app.ml.train_crop"
)

# Typical rice conditions from the dataset: warm, very humid, lots of rain.
RICE_FIELD = {**FIELD, "nitrogen": 80, "phosphorus": 45, "potassium": 40,
              "temperature": 23, "humidity": 82, "ph": 6.3, "rainfall": 240}


@pytest.fixture
def field_id(client):
    login_as(client, "a@example.com")
    return client.post("/fields", json=RICE_FIELD).json()["id"]


def test_returns_top3_sorted_with_reasons(client, field_id):
    res = client.get(f"/fields/{field_id}/recommendations")
    assert res.status_code == 200
    body = res.json()
    crops = body["crops"]
    assert len(crops) == 3
    confidences = [c["confidence"] for c in crops]
    assert confidences == sorted(confidences, reverse=True)
    assert sum(confidences) <= 1.0001
    assert crops[0]["crop"] == "rice"
    assert len(crops[0]["reasons"]) == 3
    assert body["model"]["metrics"]["test_accuracy"] > 0.9


def test_reasons_include_typical_range(client, field_id):
    reason = client.get(f"/fields/{field_id}/recommendations").json()["crops"][0]["reasons"][0]
    assert reason["typical_low"] <= reason["typical_high"]
    assert reason["label"] in {"Nitrogen", "Phosphorus", "Potassium", "Temperature", "Humidity", "pH", "Rainfall"}


def test_choose_and_clear_crop(client, field_id):
    res = client.put(f"/fields/{field_id}/crop", json={"crop": "rice"})
    assert res.status_code == 200
    assert res.json()["crop"] == "rice"
    assert client.get(f"/fields/{field_id}").json()["crop"] == "rice"
    assert client.put(f"/fields/{field_id}/crop", json={"crop": None}).json()["crop"] is None


def test_unknown_crop_rejected(client, field_id):
    assert client.put(f"/fields/{field_id}/crop", json={"crop": "pizza"}).status_code == 422


def test_cannot_use_others_field(client, field_id):
    login_as(client, "b@example.com")
    assert client.get(f"/fields/{field_id}/recommendations").status_code == 404
    assert client.put(f"/fields/{field_id}/crop", json={"crop": "rice"}).status_code == 404
