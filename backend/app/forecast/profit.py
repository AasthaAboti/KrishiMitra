"""The numbers behind a crop's profit forecast for one field. The page does the final sum
(harvest × price − cost), because the farmer can change any of the three."""

from datetime import date, timedelta
from statistics import median

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.forecast.crops import CROPS
from app.models import MarketPrice
from app.schemas.recommendation import ProfitForecast

RECENT_DAYS = 7
MIN_STATE_PRICES = 5  # fewer than this in the farmer's state is too few to trust


def recent_price(db: Session, commodities: tuple[str, ...], state: str | None) -> dict | None:
    """Middle price of the last week we have, in the farmer's state if there are enough mandis there."""
    latest: date | None = db.scalar(
        select(func.max(MarketPrice.arrival_date)).where(MarketPrice.commodity.in_(commodities)))
    if latest is None:
        return None
    rows = db.execute(select(MarketPrice.state, MarketPrice.modal_price).where(
        MarketPrice.commodity.in_(commodities),
        MarketPrice.arrival_date > latest - timedelta(days=RECENT_DAYS))).all()
    local = [r.modal_price for r in rows if state and r.state.lower() == state.lower()]
    use_state = len(local) >= MIN_STATE_PRICES
    prices = local if use_state else [r.modal_price for r in rows]
    return {"price": round(median(prices)), "price_from": state if use_state else "India", "price_date": latest}


def forecast(db: Session, crop: str, area_ha: float, location: str | None) -> ProfitForecast:
    facts = CROPS[crop]
    # The saved place looks like "Nashik, Maharashtra": the state is the last part.
    state = location.split(",")[-1].strip() if location else None
    price = recent_price(db, facts.commodities, state) if facts.commodities else None
    if price is None and facts.msp:
        price = {"price": facts.msp, "price_from": "MSP", "price_date": None}
    harvest = facts.yield_q_per_ha * area_ha if facts.yield_q_per_ha else None
    return ProfitForecast(
        area_ha=area_ha,
        harvest_q=round(harvest, 1) if harvest else None,
        cost=round(harvest * facts.cost_per_q) if harvest and facts.cost_per_q else None,
        msp=facts.msp,
        slow=facts.slow,
        **(price or {}),
    )
