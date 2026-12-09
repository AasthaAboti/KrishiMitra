"""Market price tests: parsing, the n8n ingest endpoint, the prices API and chat context."""


import pytest

from app.core.config import settings
from app.market.context import market_sources, match_commodities, wants_prices
from app.market.parse import parse_records
from tests.test_chat import parse_sse
from tests.test_fields import FIELD, login_as

TOKEN = "test-ingest-token"


def rec(commodity="Wheat", market="Indore", modal="2450", day="05/12/2026", state="Madhya Pradesh"):
    return {"state": state, "district": "Indore", "market": market, "commodity": commodity,
            "variety": "Other", "grade": "FAQ", "arrival_date": day,
            "min_price": "2300", "max_price": "2600", "modal_price": modal}


@pytest.fixture
def ingest(client, monkeypatch):
    monkeypatch.setattr(settings, "market_ingest_token", TOKEN)

    def send(records, token=TOKEN):
        return client.post("/market/ingest", json={"records": records},
                           headers={"X-Ingest-Token": token})
    return send


def test_parse_accepts_both_key_styles_and_skips_bad_rows():
    old_style = {"State": "Punjab", "District": "Ludhiana", "Market": "Khanna", "Commodity": "Paddy(Dhan)(Common)",
                 "Variety": "Common", "Grade": "FAQ", "Arrival_Date": "2026-12-05",
                 "Min_x0020_Price": "2,300", "Max_x0020_Price": 2400, "Modal_x0020_Price": "2389.0"}
    rows, skipped = parse_records([rec(), old_style, rec(modal="abc"), {"state": "x"}])
    assert skipped == 2
    assert rows[1]["commodity"] == "Paddy(Dhan)(Common)"
    assert (rows[1]["min_price"], rows[1]["modal_price"], rows[1]["max_price"]) == (2300, 2389, 2400)
    assert str(rows[0]["arrival_date"]) == "2026-12-05"


def test_parse_fixes_swapped_min_max():
    rows, _ = parse_records([{**rec(), "min_price": "2600", "max_price": "2300"}])
    assert (rows[0]["min_price"], rows[0]["modal_price"], rows[0]["max_price"]) == (2300, 2450, 2600)


def test_ingest_needs_the_token(client, ingest, monkeypatch):
    assert ingest([rec()], token="wrong").status_code == 401
    assert ingest([rec()], token="").status_code == 401
    monkeypatch.setattr(settings, "market_ingest_token", None)
    assert ingest([rec()]).status_code == 503  # not configured = closed


def test_ingest_is_idempotent(client, ingest):
    assert ingest([rec(), rec(market="Dewas"), rec(modal="bad")]).json() == \
        {"received": 3, "saved": 2, "skipped": 1}
    # Same rows again (an n8n retry) with a new price: updated, not duplicated.
    ingest([rec(modal="2500"), rec(market="Dewas")])
    login_as(client, "a@example.com")
    prices = client.get("/market/prices").json()
    assert len(prices) == 2
    assert {p["market"]: p["modal_price"] for p in prices}["Indore"] == 2500


def test_prices_need_login_and_filter(client, ingest):
    ingest([rec(), rec(commodity="Soyabean", modal="4400"), rec(state="Rajasthan", market="Kota"),
            rec(day="01/10/2026", market="Old")])
    assert client.get("/market/prices").status_code == 401
    login_as(client, "a@example.com")
    assert client.get("/market/commodities").json() == ["Soyabean", "Wheat"]
    wheat = client.get("/market/prices", params={"commodity": "wheat"}).json()
    assert {p["market"] for p in wheat} == {"Indore", "Kota"}  # "Old" is outside the 7 days
    kota = client.get("/market/prices", params={"commodity": "Wheat", "state": "rajasthan"}).json()
    assert [p["market"] for p in kota] == ["Kota"]


def test_wants_prices():
    assert wants_prices("What is the wheat price today?")
    assert wants_prices("gehu ka bhav kya hai")
    assert wants_prices("गेहूं का भाव क्या है")
    assert not wants_prices("How do I control pests in maize?")


def test_match_commodities_uses_question_then_field_crop():
    known = ["Paddy(Dhan)(Common)", "Wheat", "Wheat Atta", "Bengal Gram(Gram)(Whole)"]
    known += ["Rice"]
    assert match_commodities("wheat price?", [], known) == ["Wheat"]  # not Rice (p-rice), not Atta
    assert match_commodities("atta rate", [], known) == ["Wheat Atta"]
    assert match_commodities("gram bhav", [], known) == ["Bengal Gram(Gram)(Whole)"]

    class F:
        crop = "rice"
    assert match_commodities("what price will I get?", [F()], known) == ["Paddy(Dhan)(Common)"]


def test_market_sources_says_when_there_is_no_data(db):
    sources = market_sources(db, "cotton price today", [])
    assert sources[0]["title"] == "Mandi prices: no data"
    assert "Do not guess" in sources[0]["content"]


def test_chat_includes_mandi_prices(client, ingest, fake_claude):
    ingest([rec(), rec(market="Dewas", modal="2380"), rec(market="Ujjain", modal="2520")])
    login_as(client, "a@example.com")
    client.post("/fields", json=FIELD)
    events = parse_sse(client.post("/chat", json={"message": "What is the wheat price?"}).text)
    sources = events[0][1]
    assert {"type": "market", "title": "Mandi prices: Wheat", "heading": "05 Dec 2026",
            "source": "data.gov.in (Agmarknet), ₹ per quintal"} in sources
    prompt = fake_claude[0][-1]["content"]
    assert "median ₹2,450" in prompt and "Ujjain (Indore, Madhya Pradesh) ₹2,520" in prompt


def test_chat_without_price_question_has_no_market_source(client, ingest, fake_claude):
    ingest([rec()])
    login_as(client, "a@example.com")
    events = parse_sse(client.post("/chat", json={"message": "How to sow wheat?"}).text)
    assert all(s["type"] != "market" for s in events[0][1])


def test_ingest_payload_size_is_limited(client, ingest):
    assert ingest([rec()] * 10_001).status_code == 422


def test_outlier_prices_are_not_listed_as_best_mandis(client, ingest, fake_claude):
    ingest([rec(), rec(market="Dewas", modal="2380"), rec(market="Ujjain", modal="2520"),
            {**rec(market="Faraway", modal="8750"), "max_price": "9000"}])
    login_as(client, "a@example.com")
    client.post("/chat", json={"message": "wheat price?"})
    prompt = fake_claude[0][-1]["content"]
    assert "highest ₹8,750" in prompt  # still reported as the range...
    assert "Faraway" not in prompt     # ...but not suggested as a place to sell
