import enum
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, Enum, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class SeasonType(str, enum.Enum):
    kharif = "kharif"  # monsoon crop, sown June-July
    rabi = "rabi"      # winter crop, sown Oct-Dec
    zaid = "zaid"      # short summer crop, Mar-June


class EntryKind(str, enum.Enum):
    expense = "expense"
    income = "income"


EXPENSE_CATEGORIES = ("seed", "fertiliser", "pesticide", "labour", "irrigation", "machinery",
                      "land_rent", "transport", "other")
INCOME_CATEGORIES = ("crop_sale", "byproduct", "subsidy", "other")


class Season(Base):
    """One crop cycle on (optionally) one field, e.g. "Rabi 2026 - Wheat on North plot"."""

    __tablename__ = "seasons"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    # Deleting a field keeps its money history; the season just loses the link.
    field_id: Mapped[int | None] = mapped_column(
        ForeignKey("fields.id", ondelete="SET NULL"), index=True, default=None
    )
    season_type: Mapped[SeasonType] = mapped_column(Enum(SeasonType, name="season_type"))
    year: Mapped[int] = mapped_column(Integer)
    crop: Mapped[str] = mapped_column(String(40))
    area_hectares: Mapped[float | None] = mapped_column(Float, default=None)  # for profit per ha
    start_date: Mapped[date] = mapped_column(Date)
    notes: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    entries: Mapped[list["Entry"]] = relationship(
        back_populates="season", cascade="all, delete-orphan", order_by="Entry.entry_date"
    )


class Entry(Base):
    """One expense or income line in a season. Amounts are whole rupees."""

    __tablename__ = "finance_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    season_id: Mapped[int] = mapped_column(ForeignKey("seasons.id", ondelete="CASCADE"), index=True)
    kind: Mapped[EntryKind] = mapped_column(Enum(EntryKind, name="entry_kind"))
    category: Mapped[str] = mapped_column(String(30))
    amount: Mapped[int] = mapped_column(Integer)
    entry_date: Mapped[date] = mapped_column(Date)
    quantity_quintals: Mapped[float | None] = mapped_column(Float, default=None)  # for crop sales
    note: Mapped[str] = mapped_column(String(200), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    season: Mapped[Season] = relationship(back_populates="entries")

    __table_args__ = (CheckConstraint("amount > 0", name="ck_entry_amount_positive"),)
