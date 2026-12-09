"""Turn raw data.gov.in mandi records into clean rows.

The API has used two naming styles: "modal_price" and "Modal_x0020_Price" (an encoded space).
We accept both so a format change upstream doesn't silently break the daily import.
"""

from datetime import date, datetime

TEXT_FIELDS = ("state", "district", "market", "commodity", "variety", "grade")
PRICE_FIELDS = ("min_price", "max_price", "modal_price")


def _norm_key(key: str) -> str:
    return key.replace("_x0020_", "_").replace(" ", "_").strip().lower()


def _parse_date(value) -> date:
    text = str(value).strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            pass
    raise ValueError(f"bad date {value!r}")


def _parse_price(value) -> int:
    price = round(float(str(value).replace(",", "").strip()))
    if not 0 < price < 10_000_000:  # rupees per quintal; anything outside is junk
        raise ValueError(f"bad price {value!r}")
    return price


def parse_record(raw: dict) -> dict:
    """Raises ValueError (or KeyError) for a record we can't trust."""
    rec = {_norm_key(k): v for k, v in raw.items()}
    row = {f: " ".join(str(rec.get(f) or "").split())[:120] for f in TEXT_FIELDS}
    for f in ("state", "district", "market", "commodity"):
        if not row[f]:
            raise ValueError(f"missing {f}")
    row["arrival_date"] = _parse_date(rec["arrival_date"])
    for f in PRICE_FIELDS:
        row[f] = _parse_price(rec[f])
    if not row["min_price"] <= row["modal_price"] <= row["max_price"]:
        # Some rows have min/max swapped; keep them only if sorting makes sense.
        lo, mid, hi = sorted((row["min_price"], row["modal_price"], row["max_price"]))
        row["min_price"], row["modal_price"], row["max_price"] = lo, mid, hi
    return row


def parse_records(raws: list[dict]) -> tuple[list[dict], int]:
    rows, skipped = [], 0
    for raw in raws:
        try:
            rows.append(parse_record(raw))
        except (ValueError, KeyError, TypeError):
            skipped += 1
    return rows, skipped
