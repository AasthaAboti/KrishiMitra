"""Pull today's mandi prices straight from data.gov.in (same job n8n does daily).

Run with:  python -m app.market.fetch [--state Maharashtra] [--max 5000]
Needs DATA_GOV_IN_API_KEY in .env (free: register at https://data.gov.in).
"""

import argparse

import httpx

from app.core.config import settings
from app.database import SessionLocal
from app.market.parse import parse_records
from app.market.store import upsert_prices

RESOURCE_URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
PAGE = 1000


def fetch(state: str | None, max_rows: int) -> list[dict]:
    if not settings.data_gov_in_api_key:
        raise SystemExit("Set DATA_GOV_IN_API_KEY in .env first (free key from data.gov.in).")
    records: list[dict] = []
    with httpx.Client(timeout=60) as client:
        while len(records) < max_rows:
            params = {"api-key": settings.data_gov_in_api_key, "format": "json",
                      "limit": PAGE, "offset": len(records)}
            if state:
                params["filters[state.keyword]"] = state
            res = client.get(RESOURCE_URL, params=params)
            res.raise_for_status()
            body = res.json()
            if "error" in body:
                raise SystemExit(f"data.gov.in error: {body['error']}")
            page = body.get("records", [])
            records.extend(page)
            if len(page) < PAGE:
                break
    return records


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--state")
    ap.add_argument("--max", type=int, default=5000)
    args = ap.parse_args()
    raw = fetch(args.state, args.max)
    rows, skipped = parse_records(raw)
    with SessionLocal() as db:
        saved = upsert_prices(db, rows)
    print({"fetched": len(raw), "saved": saved, "skipped": skipped})
