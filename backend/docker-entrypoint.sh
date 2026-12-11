#!/bin/sh
# Runs every time the backend container starts.
set -e

# 1. Bring the database tables up to date (safe to repeat: does nothing if already current).
alembic upgrade head

# 2. Load the crop guides into the chat's search index (skips guides that haven't changed).
python -m app.rag.ingest

# 3. Start the API. --proxy-headers: trust https info from the hosting proxy in front of us.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*"
