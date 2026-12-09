"""One request that gathers everything the dashboard shows (fields, money, prices)."""

from datetime import date
from statistics import median

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.deps import get_current_user
from app.database import get_db
from app.market.context import match_commodities
from app.models import Field, MarketPrice, Season, User
from app.routers.finance import label, totals
from app.schemas.field import FieldOut
from app.schemas.finance import Totals

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


class CropPrice(BaseModel):
    commodity: str
    date: date
    median_modal: int  # ₹ per quintal, across all mandis that day
    mandis: int
    previous_date: date | None
    change_pct: float | None  # vs the previous day we have data for


class SeasonBrief(BaseModel):
    id: int
    label: str
    profit: int
    in_progress: bool


class DashboardField(FieldOut):
    latest_season: SeasonBrief | None
    price: CropPrice | None


class DashboardOut(BaseModel):
    fields: list[DashboardField]
    field_count: int
    total_area_ha: float
    money: Totals  # all seasons together
    seasons: list[SeasonBrief]  # oldest first, for the profit chart


def _median_on(db: Session, commodity: str, day: date) -> tuple[int, int]:
    prices = db.scalars(select(MarketPrice.modal_price).where(
        MarketPrice.commodity == commodity, MarketPrice.arrival_date == day)).all()
    return round(median(prices)), len(prices)


def crop_price(db: Session, commodity: str) -> CropPrice | None:
    dates = db.scalars(
        select(MarketPrice.arrival_date).where(MarketPrice.commodity == commodity)
        .distinct().order_by(MarketPrice.arrival_date.desc()).limit(2)
    ).all()
    if not dates:
        return None
    mid, count = _median_on(db, commodity, dates[0])
    prev_date = dates[1] if len(dates) > 1 else None
    change = None
    if prev_date:
        prev_mid, _ = _median_on(db, commodity, prev_date)
        change = round((mid - prev_mid) / prev_mid * 100, 1) if prev_mid else None
    return CropPrice(commodity=commodity, date=dates[0], median_modal=mid, mandis=count,
                     previous_date=prev_date, change_pct=change)


def brief(s: Season) -> SeasonBrief:
    t = totals(s.entries, s.area_hectares)
    return SeasonBrief(id=s.id, label=label(s), profit=t.profit, in_progress=t.income == 0)


@router.get("", response_model=DashboardOut)
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fields = db.scalars(select(Field).where(Field.owner_id == user.id).order_by(Field.id)).all()
    seasons = db.scalars(
        select(Season).where(Season.owner_id == user.id)
        .options(selectinload(Season.entries))
        .order_by(Season.start_date, Season.id)
    ).all()

    known = db.scalars(select(MarketPrice.commodity).distinct()).all() if fields else []
    prices: dict[str, CropPrice | None] = {}  # one lookup per crop, not per field
    out = []
    for f in fields:
        latest = next((s for s in reversed(seasons) if s.field_id == f.id), None)
        price = None
        if f.crop:
            if f.crop not in prices:
                matches = match_commodities("", [f], known)
                prices[f.crop] = crop_price(db, matches[0]) if matches else None
            price = prices[f.crop]
        out.append(DashboardField(**FieldOut.model_validate(f).model_dump(),
                                  latest_season=brief(latest) if latest else None, price=price))

    all_entries = [e for s in seasons for e in s.entries]
    return DashboardOut(
        fields=out,
        field_count=len(fields),
        total_area_ha=round(sum(f.area_hectares for f in fields), 3),
        money=totals(all_entries, None),
        seasons=[brief(s) for s in seasons],
    )
