import hmac
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field as PydField
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.database import get_db
from app.market.parse import parse_records
from app.market.store import upsert_prices
from app.models import MarketPrice, User

router = APIRouter(prefix="/market", tags=["market"])


class IngestIn(BaseModel):
    records: list[dict] = PydField(max_length=10_000)  # raw data.gov.in records


class IngestOut(BaseModel):
    received: int
    saved: int
    skipped: int


class PriceOut(BaseModel):
    arrival_date: date
    state: str
    district: str
    market: str
    commodity: str
    variety: str
    min_price: int
    max_price: int
    modal_price: int

    model_config = {"from_attributes": True}


def check_ingest_token(x_ingest_token: str = Header(default="")):
    """n8n proves it's allowed to write prices with a shared secret (not a user login)."""
    expected = settings.market_ingest_token
    if not expected:
        raise HTTPException(503, "Market ingest is not configured")
    if not hmac.compare_digest(x_ingest_token.encode(), expected.encode()):
        raise HTTPException(401, "Bad ingest token")


@router.post("/ingest", response_model=IngestOut, dependencies=[Depends(check_ingest_token)])
def ingest(body: IngestIn, db: Session = Depends(get_db)):
    rows, skipped = parse_records(body.records)
    saved = upsert_prices(db, rows)
    return IngestOut(received=len(body.records), saved=saved, skipped=skipped)


@router.get("/commodities", response_model=list[str])
def commodities(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(MarketPrice.commodity).distinct().order_by(MarketPrice.commodity)).all()


@router.get("/states", response_model=list[str])
def states(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(MarketPrice.state).distinct().order_by(MarketPrice.state)).all()


@router.get("/prices", response_model=list[PriceOut])
def prices(
    commodity: str | None = Query(None, max_length=80),
    state: str | None = Query(None, max_length=80),
    days: int = Query(7, ge=1, le=90),
    limit: int = Query(200, ge=1, le=500),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Latest prices, newest first. 'days' counts back from the newest data we have."""
    latest = db.scalar(select(func.max(MarketPrice.arrival_date)))
    if latest is None:
        return []
    q = select(MarketPrice).where(MarketPrice.arrival_date > latest - timedelta(days=days))
    if commodity:
        q = q.where(func.lower(MarketPrice.commodity) == commodity.lower())
    if state:
        q = q.where(func.lower(MarketPrice.state) == state.lower())
    q = q.order_by(MarketPrice.arrival_date.desc(), MarketPrice.commodity, MarketPrice.market)
    return db.scalars(q.limit(limit)).all()
