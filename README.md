# KrishiMitra

An AI farm advisor: crop recommendations, a farming chat assistant, live market prices,
season finance tracking and a 3D farm dashboard.

## Layout

```
KrishiMitra/
├── backend/    FastAPI + PostgreSQL (API, auth, ML models, RAG)
├── frontend/   Next.js + Tailwind + shadcn/ui (the app farmers use)
└── docker-compose.yml   db + n8n for development; add --profile app for the full stack
```

## Run everything in Docker

```bash
cp .env.example .env        # then fill in the secrets
docker compose --profile app up -d --build
```

Open http://localhost:3000 (or the `APP_PORT` you set). The backend updates the database, loads the
crop guides and trains the crop model by itself. The AI chat uses Ollama running on your computer.

## Deploy

- **Frontend → Vercel:** import the repo, set *Root Directory* to `frontend`, and add the
  environment variable `BACKEND_URL` = your backend's public https address. Redeploy after changing it.
- **Backend:** any host that runs Docker images (`backend/Dockerfile`), plus Postgres with pgvector.
  Set the same variables as `.env`, with `COOKIE_SECURE=true` and `CORS_ORIGINS` = your Vercel address.
