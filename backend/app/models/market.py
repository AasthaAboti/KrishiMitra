from datetime import date, datetime

from sqlalchemy import Date, DateTime, Index, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class MarketPrice(Base):
    """One day's price for one commodity variety at one mandi (from data.gov.in / Agmarknet).

    Prices are in rupees per quintal (100 kg), as published.
    """

    __tablename__ = "market_prices"

    id: Mapped[int] = mapped_column(primary_key=True)
    arrival_date: Mapped[date] = mapped_column(Date, index=True)
    state: Mapped[str] = mapped_column(String(80))
    district: Mapped[str] = mapped_column(String(80))
    market: Mapped[str] = mapped_column(String(120))
    commodity: Mapped[str] = mapped_column(String(80))
    variety: Mapped[str] = mapped_column(String(120), default="")
    grade: Mapped[str] = mapped_column(String(40), default="")
    min_price: Mapped[int] = mapped_column(Integer)
    max_price: Mapped[int] = mapped_column(Integer)
    modal_price: Mapped[int] = mapped_column(Integer)  # the most common price that day
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        # The same row arriving twice (n8n retry, re-run) updates instead of duplicating.
        UniqueConstraint("arrival_date", "state", "district", "market", "commodity", "variety",
                         "grade", name="uq_market_price_row"),
        Index("ix_market_prices_commodity_date", "commodity", "arrival_date"),
    )
