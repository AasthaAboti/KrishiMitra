from datetime import date

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.finance import EXPENSE_CATEGORIES, INCOME_CATEGORIES, EntryKind, SeasonType

MAX_AMOUNT = 10_000_000  # ₹1 crore per line: far above any smallholder expense, catches typos


class SeasonIn(BaseModel):
    season_type: SeasonType
    year: int = Field(ge=2000, le=2100)
    crop: str = Field(min_length=1, max_length=40)
    field_id: int | None = None
    area_hectares: float | None = Field(default=None, gt=0, le=1000)
    start_date: date
    notes: str = Field(default="", max_length=500)


class EntryIn(BaseModel):
    kind: EntryKind
    category: str
    amount: int = Field(gt=0, le=MAX_AMOUNT)  # whole rupees
    entry_date: date
    quantity_quintals: float | None = Field(default=None, gt=0, le=100_000)
    note: str = Field(default="", max_length=200)

    @model_validator(mode="after")
    def check_category(self):
        allowed = EXPENSE_CATEGORIES if self.kind == EntryKind.expense else INCOME_CATEGORIES
        if self.category not in allowed:
            raise ValueError(f"Category must be one of: {', '.join(allowed)}")
        if self.quantity_quintals is not None and self.category != "crop_sale":
            raise ValueError("Quantity is only for crop sales")
        return self


class EntryOut(EntryIn):
    model_config = ConfigDict(from_attributes=True)
    id: int


class Totals(BaseModel):
    expense: int
    income: int
    profit: int  # income - expense; negative = loss
    profit_per_ha: int | None


class SeasonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    label: str  # e.g. "Rabi 2026 · Wheat"
    season_type: SeasonType
    year: int
    crop: str
    field_id: int | None
    field_name: str | None
    area_hectares: float | None
    start_date: date
    notes: str
    totals: Totals


class SeasonDetail(SeasonOut):
    entries: list[EntryOut]
    expense_by_category: dict[str, int]
    income_by_category: dict[str, int]
    quintals_sold: float
    avg_sale_price: int | None  # ₹ per quintal, when quantities were entered


class Change(BaseModel):
    compared_to: str  # label of the previous season
    profit_change: int
    profit_change_pct: float | None  # None when the previous profit was 0


class SeasonSummary(BaseModel):
    id: int
    label: str
    start_date: date
    totals: Totals
    in_progress: bool  # no income recorded yet (crop not sold), so profit isn't final
    change: Change | None  # vs the latest earlier season that had income; None while in progress


class FinanceSummary(BaseModel):
    seasons: list[SeasonSummary]  # oldest first, for charts
    all_time: Totals
