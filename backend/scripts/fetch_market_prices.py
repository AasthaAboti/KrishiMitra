"""Fetch today's mandi prices from data.gov.in and send them to the KrishiMitra backend.

Does the same job as the n8n workflow, for the online site (run daily by GitHub Actions).
Uses only the Python standard library, so it needs no install step.

Environment: DATA_GOV_IN_API_KEY, KRISHIMITRA_API_URL, MARKET_INGEST_TOKEN.
"""

import json
import os
import sys
import time
import urllib.parse
import urllib.request

RESOURCE = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
PAGE, MAX_ROWS, BATCH = 1000, 20_000, 5000


def get_json(url: str, timeout: int = 60) -> dict:
    with urllib.request.urlopen(url, timeout=timeout) as res:
        return json.load(res)


def fetch_records(key: str) -> list[dict]:
    records: list[dict] = []
    while len(records) < MAX_ROWS:
        qs = urllib.parse.urlencode({"api-key": key, "format": "json", "limit": PAGE, "offset": len(records)})
        body = get_json(f"{RESOURCE}?{qs}")
        if body.get("error"):
            sys.exit(f"data.gov.in: {body['error']}")
        page = body.get("records") or []
        records += page
        if len(page) < PAGE:
            break
    return records


def wait_for_backend(api: str, minutes: int = 10) -> None:
    """A free Hugging Face Space sleeps when unused; the first request wakes it up."""
    deadline = time.time() + minutes * 60
    while True:
        try:
            if get_json(f"{api}/health", timeout=30).get("status") == "ok":
                return
        except Exception as exc:  # still starting
            if time.time() > deadline:
                sys.exit(f"Backend did not wake up: {exc}")
        time.sleep(20)


def main() -> None:
    key = os.environ["DATA_GOV_IN_API_KEY"]
    api = os.environ["KRISHIMITRA_API_URL"].rstrip("/")
    token = os.environ["MARKET_INGEST_TOKEN"]

    records = fetch_records(key)
    print(f"Fetched {len(records)} price rows from data.gov.in")
    if not records:
        return
    wait_for_backend(api)
    for i in range(0, len(records), BATCH):
        req = urllib.request.Request(
            f"{api}/market/ingest",
            data=json.dumps({"records": records[i : i + BATCH]}).encode(),
            headers={"Content-Type": "application/json", "X-Ingest-Token": token},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=180) as res:
            print(f"Batch {i // BATCH + 1}: {res.read().decode()}")


if __name__ == "__main__":
    main()
