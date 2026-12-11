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

## Put it online (all free tiers)

| Part | Host | How it gets there |
|---|---|---|
| Database | **Neon** (Postgres + pgvector) | tables are created by the backend on start |
| Backend | **Hugging Face Space** (Docker) | `.github/workflows/deploy-backend.yml` on every push to `main` that changes `backend/` |
| Frontend | **Vercel** | Vercel builds on every push to `main` |
| Chat model | **Google Gemini** free API | `LLM_PROVIDER=gemini` (Ollama stays for local use) |
| Mandi prices | **GitHub Actions** | `.github/workflows/market-prices.yml`, daily at 7 PM IST |

1. **Neon:** create a project, copy its connection string (`postgresql://…?sslmode=require`).
2. **Hugging Face:** create a Space (SDK: Docker, blank), and a *write* access token.
   In the Space → Settings → Variables and secrets add these **secrets**:
   `DATABASE_URL` (from Neon), `JWT_SECRET` (long random string), `MARKET_INGEST_TOKEN`
   (long random string), `GEMINI_API_KEY` (from Google AI Studio), and these **variables**:
   `LLM_PROVIDER=gemini`, `COOKIE_SECURE=true`, `CORS_ORIGINS=https://<your-app>.vercel.app`.
3. **GitHub** repo → Settings → Secrets and variables → Actions:
   secrets `HF_TOKEN`, `DATA_GOV_IN_API_KEY`, `MARKET_INGEST_TOKEN` (same as on Hugging Face);
   variables `HF_SPACE` (`your-name/space-name`) and `KRISHIMITRA_API_URL`
   (`https://your-name-space-name.hf.space`). Then run *Deploy backend to Hugging Face*
   from the Actions tab once.
4. **Vercel:** import the repo, *Root Directory* `frontend`, environment variable
   `BACKEND_URL` = the `.hf.space` address. The browser only talks to Vercel; Vercel passes
   `/api/*` on to the backend, so the login cookie stays on your own site.

A free Space sleeps after 2 days without visits; the first visit after that takes a minute or
two while it wakes up (the daily price job also wakes it).
