import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# The FastAPI "app" object: every route (URL) we add later hangs off this.
app = FastAPI(
    title="KrishiMitra API",
    description="Backend for the KrishiMitra AI farm advisor",
    version="0.1.0",
)

# CORS: browsers block a page on one address (localhost:3000) from calling
# another (localhost:8000) unless the backend says that address is allowed.
# We list exactly which frontends may call us, never "*" (everyone).
allowed_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# A health check: the simplest possible route.
# Docker, Vercel and our frontend will call this to ask "is the backend alive?"
@app.get("/health")
def health():
    return {"status": "ok", "service": "krishimitra-api"}
