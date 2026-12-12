# KrishiMitra backend

FastAPI app for KrishiMitra: login, fields, crop recommendation (XGBoost + SHAP),
AI chat (RAG over crop guides), mandi prices and farm accounts.

Online it runs on Render from this folder's `Dockerfile` (see `render.yaml` and the main README).

Settings come from environment variables (on Render: the service → Environment):
`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE`, `CORS_ORIGINS`, `LLM_PROVIDER`, `GEMINI_API_KEY`,
`MARKET_INGEST_TOKEN`.
