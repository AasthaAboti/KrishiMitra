from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers import alerts, auth, chat, dashboard, fields, finance, market, recommendations, weather

# The FastAPI "app" object: every route (URL) we add later hangs off this.
app = FastAPI(
    title="KrishiMitra API",
    description="Backend for the KrishiMitra AI farm advisor",
    version="0.1.0",
)

# CORS: browsers block a page on one address (localhost:3000) from calling
# another (localhost:8000) unless the backend says that address is allowed.
# We list exactly which frontends may call us, never "*" (everyone).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(fields.router)
app.include_router(recommendations.router)
app.include_router(chat.router)
app.include_router(market.router)
app.include_router(finance.router)
app.include_router(dashboard.router)
app.include_router(weather.router)
app.include_router(alerts.router)


# A health check: the simplest possible route.
# Docker, Vercel and our frontend will call this to ask "is the backend alive?"
@app.get("/health")
def health():
    return {"status": "ok", "service": "krishimitra-api"}
