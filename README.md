# KrishiMitra

An AI farm advisor: crop recommendations, a farming chat assistant, live market prices,
season finance tracking and a 3D farm dashboard.

## Open the app

| | Address | How |
|---|---|---|
| **Live online** (any device, any time) | https://krishi-mitra-ruby-chi.vercel.app | just open the link |
| **On this Mac** | http://localhost:3000 | start it first (below), with Docker Desktop open |

Start on this Mac (from the KrishiMitra folder in Terminal), then open http://localhost:3000:

```bash
docker compose --profile app up -d --build
```

Stop it (your data is kept):

```bash
docker compose --profile app stop
```

The online and Mac versions have separate databases, so each has its own accounts.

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

## Put it online (all free tiers)

| Part | Host | How it gets there |
|---|---|---|
| Database | **Neon** (Postgres + pgvector) | tables are created by the backend on start |
| Backend | **Render** (Docker, free plan, 512 MB) | `render.yaml`; Render rebuilds on every push to `main` |
| Frontend | **Vercel** | Vercel builds on every push to `main` |
| Chat model | **Google Gemini** free API | `LLM_PROVIDER=gemini` (Ollama stays for local use) |
| Mandi prices | **GitHub Actions** | `.github/workflows/market-prices.yml`, daily at 7 PM IST |

1. **Neon:** create a project, copy its connection string (`postgresql://…?sslmode=require`).
2. **Render:** New → Blueprint → pick this repo. It reads `render.yaml` and asks for
   `DATABASE_URL` (Neon), `JWT_SECRET` and `MARKET_INGEST_TOKEN` (two long random strings:
   `openssl rand -hex 32`), `GEMINI_API_KEY` (Google AI Studio) and `CORS_ORIGINS`
   (your Vercel address; fill it in after step 3 if you don't know it yet).
3. **Vercel:** import the repo, *Root Directory* `frontend`, environment variable
   `BACKEND_URL` = the Render address (`https://krishimitra-api-xxxx.onrender.com`).
   The browser only talks to Vercel; Vercel passes `/api/*` on to the backend, so the login
   cookie stays on your own site.
4. **GitHub** repo → Settings → Secrets and variables → Actions: secrets `DATA_GOV_IN_API_KEY`
   and `MARKET_INGEST_TOKEN` (same as on Render), variable `KRISHIMITRA_API_URL` (the Render
   address). Run *Daily mandi prices* once from the Actions tab to fill prices straight away.

The free Render service sleeps after 15 minutes without visits; the first visit after that
takes about a minute while it wakes up. The chat's search model runs on ONNX Runtime (no
PyTorch) so the backend fits in the free 512 MB.
