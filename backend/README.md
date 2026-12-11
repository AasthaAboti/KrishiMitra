---
title: KrishiMitra API
emoji: 🌾
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 8000
pinned: false
---

# KrishiMitra backend

FastAPI app for KrishiMitra: login, fields, crop recommendation (XGBoost + SHAP),
AI chat (RAG over crop guides), mandi prices and farm accounts.

The block at the top is for Hugging Face Spaces, which runs this folder's `Dockerfile`.
It is pushed there by `.github/workflows/deploy-backend.yml`; see the main README.

Settings come from environment variables (on Hugging Face: Space → Settings → Variables and secrets):
`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE`, `CORS_ORIGINS`, `LLM_PROVIDER`, `GEMINI_API_KEY`,
`MARKET_INGEST_TOKEN`.
