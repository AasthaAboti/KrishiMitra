from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.deps import get_current_user
from app.database import get_db
from app.models import Entry, EntryKind, Field, Season, User
from app.routers.fields import get_own_field
from app.schemas.finance import (
    Change, EntryIn, EntryOut, FinanceSummary, SeasonDetail, SeasonIn, SeasonOut,
    SeasonSummary, Totals,
)

router = APIRouter(tags=["finance"])


# --- helpers -----------------------------------------------------------------

def label(s: Season) -> str:
    return f"{s.season_type.value.title()} {s.year} · {s.crop.title()}"


def totals(entries: list[Entry], area: float | None) -> Totals:
    expense = sum(e.amount for e in entries if e.kind == EntryKind.expense)
    income = sum(e.amount for e in entries if e.kind == EntryKind.income)
    profit = income - expense
    per_ha = round(profit / area) if area else None
    return Totals(expense=expense, income=income, profit=profit, profit_per_ha=per_ha)


def season_out(s: Season, db: Session) -> SeasonOut:
    field = db.get(Field, s.field_id) if s.field_id else None
    return SeasonOut(
        id=s.id, label=label(s), season_type=s.season_type, year=s.year, crop=s.crop,
        field_id=s.field_id, field_name=field.name if field else None,
        area_hectares=s.area_hectares, start_date=s.start_date, notes=s.notes,
        totals=totals(s.entries, s.area_hectares),
    )


def season_detail(s: Season, db: Session) -> SeasonDetail:
    by_cat = {EntryKind.expense: defaultdict(int), EntryKind.income: defaultdict(int)}
    for e in s.entries:
        by_cat[e.kind][e.category] += e.amount
    sales = [e for e in s.entries if e.category == "crop_sale" and e.quantity_quintals]
    qty = sum(e.quantity_quintals for e in sales)
    return SeasonDetail(
        **season_out(s, db).model_dump(),
        entries=[EntryOut.model_validate(e) for e in s.entries],
        expense_by_category=dict(by_cat[EntryKind.expense]),
        income_by_category=dict(by_cat[EntryKind.income]),
        quintals_sold=qty,
        avg_sale_price=round(sum(e.amount for e in sales) / qty) if qty else None,
    )


def get_own_season(season_id: int, user: User, db: Session) -> Season:
    season = db.get(Season, season_id)
    if season is None or season.owner_id != user.id:  # 404, not 403: don't reveal IDs
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Season not found")
    return season


def apply_season(season: Season, data: SeasonIn, user: User, db: Session) -> None:
    if data.field_id is not None:
        field = get_own_field(data.field_id, user, db)
        if data.area_hectares is None:
            data.area_hectares = field.area_hectares  # default: the whole field
    for key, value in data.model_dump().items():
        setattr(season, key, value)
    season.crop = data.crop.strip().lower()


# --- seasons -----------------------------------------------------------------

@router.get("/seasons", response_model=list[SeasonOut])
def list_seasons(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Season).where(Season.owner_id == user.id)
        .options(selectinload(Season.entries))
        .order_by(Season.start_date.desc(), Season.id.desc())
    ).all()
    return [season_out(s, db) for s in rows]


@router.post("/seasons", response_model=SeasonDetail, status_code=status.HTTP_201_CREATED)
def create_season(data: SeasonIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    season = Season(owner_id=user.id)
    apply_season(season, data, user, db)
    db.add(season)
    db.commit()
    db.refresh(season)
    return season_detail(season, db)


@router.get("/seasons/{season_id}", response_model=SeasonDetail)
def get_season(season_id: int, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    return season_detail(get_own_season(season_id, user, db), db)


@router.put("/seasons/{season_id}", response_model=SeasonDetail)
def update_season(season_id: int, data: SeasonIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    season = get_own_season(season_id, user, db)
    apply_season(season, data, user, db)
    db.commit()
    db.refresh(season)
    return season_detail(season, db)


@router.delete("/seasons/{season_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_season(season_id: int, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    db.delete(get_own_season(season_id, user, db))  # its entries go too
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- entries -----------------------------------------------------------------

def get_own_entry(season: Season, entry_id: int, db: Session) -> Entry:
    entry = db.get(Entry, entry_id)
    if entry is None or entry.season_id != season.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Entry not found")
    return entry


@router.post("/seasons/{season_id}/entries", response_model=SeasonDetail,
             status_code=status.HTTP_201_CREATED)
def add_entry(season_id: int, data: EntryIn, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    season = get_own_season(season_id, user, db)
    season.entries.append(Entry(**data.model_dump()))
    db.commit()
    db.refresh(season)
    return season_detail(season, db)  # the page redraws totals from this


@router.put("/seasons/{season_id}/entries/{entry_id}", response_model=SeasonDetail)
def update_entry(season_id: int, entry_id: int, data: EntryIn,
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    season = get_own_season(season_id, user, db)
    entry = get_own_entry(season, entry_id, db)
    for key, value in data.model_dump().items():
        setattr(entry, key, value)
    db.commit()
    db.refresh(season)
    return season_detail(season, db)


@router.delete("/seasons/{season_id}/entries/{entry_id}", response_model=SeasonDetail)
def delete_entry(season_id: int, entry_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    season = get_own_season(season_id, user, db)
    db.delete(get_own_entry(season, entry_id, db))
    db.commit()
    db.refresh(season)
    return season_detail(season, db)


# --- summary (for charts) ----------------------------------------------------

@router.get("/finance/summary", response_model=FinanceSummary)
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    seasons = db.scalars(
        select(Season).where(Season.owner_id == user.id)
        .options(selectinload(Season.entries))
        .order_by(Season.start_date, Season.id)
    ).all()
    out: list[SeasonSummary] = []
    for s in seasons:
        t = totals(s.entries, s.area_hectares)
        in_progress = t.income == 0
        # Only compare finished seasons: a season with costs but no sale yet would look
        # like a huge drop (e.g. -1400%) that isn't real.
        prev = next((o for o in reversed(out) if not o.in_progress), None)
        change = None
        if prev and not in_progress:
            diff = t.profit - prev.totals.profit
            pct = round(diff / abs(prev.totals.profit) * 100, 1) if prev.totals.profit else None
            change = Change(compared_to=prev.label, profit_change=diff, profit_change_pct=pct)
        out.append(SeasonSummary(id=s.id, label=label(s), start_date=s.start_date,
                                 totals=t, in_progress=in_progress, change=change))
    all_entries = [e for s in seasons for e in s.entries]
    return FinanceSummary(seasons=out, all_time=totals(all_entries, None))
