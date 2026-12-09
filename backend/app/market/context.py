"""Adds recent mandi prices to the chat when a farmer asks about prices or selling."""

import re
from statistics import median

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Field, MarketPrice

# English, Hindi and Hinglish words that mean "price / market / sell".
PRICE_WORDS = re.compile(
    r"\b(price|prices|rate|rates|mandi|market|sell|selling|msp|bhav|bhaav|daam|dam|kimat|keemat)\b"
    r"|दाम|भाव|मंडी|कीमत|बेच|बाजार|बाज़ार",
    re.IGNORECASE,
)

# Our crop-model names (Feature 3) -> words used in Agmarknet commodity names.
CROP_ALIASES = {
    "rice": ["paddy"], "chickpea": ["gram"], "pigeonpeas": ["arhar", "tur"],
    "kidneybeans": ["rajma"], "mungbean": ["moong", "green gram"], "blackgram": ["urad", "black gram"],
    "lentil": ["masur", "lentil"], "mothbeans": ["moth"], "muskmelon": ["water melon", "karbuja"],
}
MAX_COMMODITIES = 3
TOP_MARKETS = 5


def wants_prices(question: str) -> bool:
    return bool(PRICE_WORDS.search(question))


def _words(text: str) -> set[str]:
    return set(re.findall(r"[a-z]{3,}", text.lower()))


def match_commodities(question: str, fields: list[Field], known: list[str]) -> list[str]:
    """Commodities named in the question; if none, the crops on the farmer's fields."""
    q_words = _words(question)
    # Whole words only: "price" must not match "Rice".
    found = [c for c in known if _words(c) & q_words]
    # An exact crop name ("Wheat") wins over products that contain it ("Wheat Atta").
    exact = [c for c in found if c.lower() in q_words]
    if exact:
        found = exact
    if not found:
        wanted = []
        for crop in {f.crop for f in fields if f.crop}:
            wanted += CROP_ALIASES.get(crop, [crop])
        found = [c for c in known if any(w in c.lower() for w in wanted)]
    # Shorter names first: "Wheat" before "Wheat Atta".
    return sorted(set(found), key=len)[:MAX_COMMODITIES]


def _summary(db: Session, commodity: str) -> dict | None:
    latest = db.scalar(select(func.max(MarketPrice.arrival_date))
                       .where(MarketPrice.commodity == commodity))
    if latest is None:
        return None
    rows = db.scalars(select(MarketPrice).where(MarketPrice.commodity == commodity,
                                                MarketPrice.arrival_date == latest)).all()
    modal = [r.modal_price for r in rows]
    mid = median(modal)
    # Ignore odd rows (special varieties, typos) far from the usual price when picking mandis.
    usual = [r for r in rows if mid / 2 <= r.modal_price <= mid * 1.5] or rows
    top = sorted(usual, key=lambda r: r.modal_price, reverse=True)[:TOP_MARKETS]
    text = (
        f"{commodity} on {latest:%d %b %Y} across {len(rows)} mandis: "
        f"modal price median ₹{mid:,.0f}, lowest ₹{min(modal):,}, highest ₹{max(modal):,} "
        f"per quintal. Highest-paying mandis (unusual prices left out): "
        + "; ".join(f"{r.market} ({r.district}, {r.state}) ₹{r.modal_price:,}" for r in top)
        + "."
    )
    return {"type": "market", "title": f"Mandi prices: {commodity}",
            "heading": f"{latest:%d %b %Y}", "source": "data.gov.in (Agmarknet), ₹ per quintal",
            "content": text}


def market_sources(db: Session, question: str, fields: list[Field]) -> list[dict]:
    if not wants_prices(question):
        return []
    known = db.scalars(select(MarketPrice.commodity).distinct()).all()
    sources = [s for c in match_commodities(question, fields, known) if (s := _summary(db, c))]
    if not sources:
        # Say so explicitly, so the model doesn't make up a price.
        sources = [{"type": "market", "title": "Mandi prices: no data", "heading": None,
                    "source": "KrishiMitra market data",
                    "content": "No recent mandi price data is available for this crop. "
                               "Do not guess a price; suggest checking agmarknet.gov.in or the local mandi."}]
    return sources
