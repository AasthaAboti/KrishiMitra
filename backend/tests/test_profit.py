from datetime import date, timedelta

import pytest

from app.forecast.crops import CROPS
from app.forecast.profit import forecast
from app.ml.features import MODEL_PATH
from app.models import MarketPrice
from tests.test_fields import login_as
from tests.test_recommendations import RICE_FIELD

DAY = date(2026, 12, 14)


def add_prices(db, commodity, state, prices, day=DAY):
    for i, p in enumerate(prices):
        db.add(MarketPrice(arrival_date=day, state=state, district="D", market=f"M{i}", commodity=commodity,
                           min_price=p, max_price=p, modal_price=p))
    db.commit()


def test_uses_prices_from_the_farmers_state(db):
    add_prices(db, "Paddy(Common)", "Maharashtra", [2500] * 5)
    add_prices(db, "Paddy(Common)", "Punjab", [2000] * 20)
    p = forecast(db, "rice", 2, "Nashik, Maharashtra")
    assert (p.harvest_q, p.price, p.price_from, p.price_date) == (87.4, 2500, "Maharashtra", DAY)
    assert p.cost == round(43.7 * 2 * 1627)


def test_too_few_local_prices_uses_all_india(db):
    add_prices(db, "Paddy(Common)", "Maharashtra", [9000])
    add_prices(db, "Paddy(Common)", "Punjab", [2000] * 20)
    p = forecast(db, "rice", 1, "Nashik, Maharashtra")
    assert (p.price, p.price_from) == (2000, "India")
    assert forecast(db, "rice", 1, None).price_from == "India"


def test_old_prices_and_other_crops_ignored(db):
    add_prices(db, "Maize", "Bihar", [2300])
    add_prices(db, "Maize", "Bihar", [9000] * 9, DAY - timedelta(days=7))
    add_prices(db, "Baby Corn", "Bihar", [5000] * 9)
    assert forecast(db, "maize", 1, None).price == 2300


def test_no_mandi_price_falls_back_to_support_price(db):
    p = forecast(db, "lentil", 1, None)
    assert (p.price, p.price_from, p.price_date) == (7390, "MSP", None)


def test_no_invented_numbers(db):
    fruit = forecast(db, "mango", 1, None)
    assert fruit.harvest_q == 96.7 and fruit.cost is None and fruit.price is None and fruit.slow
    unknown = forecast(db, "mothbeans", 1, None)
    assert unknown.harvest_q is None and unknown.cost is None and unknown.price is None


def test_government_margin_is_at_least_half_of_cost():
    # MSP is set at 1.5 × cost or more, so this catches a mistyped figure.
    for name, c in CROPS.items():
        assert (c.cost_per_q is None) == (c.msp is None), name
        if c.msp:
            assert 1.49 < c.msp / c.cost_per_q < 2, name


@pytest.mark.skipif(not MODEL_PATH.exists(), reason="Train the model first")
def test_every_model_crop_covered_and_sent_with_advice(client, db):
    from app.ml import crop_model
    assert set(crop_model.known_crops()) == set(CROPS)
    add_prices(db, "Paddy(Common)", "Punjab", [2400] * 5)
    login_as(client, "Ravi Kumar")
    fid = client.post("/fields", json=RICE_FIELD).json()["id"]
    rice = client.get(f"/fields/{fid}/recommendations").json()["crops"][0]
    assert rice["crop"] == "rice"
    assert (rice["profit"]["area_ha"], rice["profit"]["harvest_q"], rice["profit"]["price"]) == (0.96, 42.0, 2400)
