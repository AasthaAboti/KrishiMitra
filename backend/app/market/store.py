from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import MarketPrice

KEY = ("arrival_date", "state", "district", "market", "commodity", "variety", "grade")


def upsert_prices(db: Session, rows: list[dict]) -> int:
    """Insert new rows; if the same mandi/commodity/day already exists, update its prices."""
    if not rows:
        return 0
    # Drop duplicates inside one batch (Postgres refuses to update the same row twice).
    unique = list({tuple(r[k] for k in KEY): r for r in rows}.values())
    stmt = insert(MarketPrice).values(unique)
    stmt = stmt.on_conflict_do_update(
        constraint="uq_market_price_row",
        set_={c: stmt.excluded[c] for c in ("min_price", "max_price", "modal_price", "fetched_at")},
    )
    db.execute(stmt)
    db.commit()
    return len(unique)
