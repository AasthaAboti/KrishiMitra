from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"  # KrishiMitra/.env


class Settings(BaseSettings):
    """All settings come from environment variables or the root .env file."""

    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")

    # Local database (Docker on this computer)...
    postgres_user: str = ""
    postgres_password: str = ""
    postgres_db: str = ""
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    # ...or one full connection string from a hosted database (e.g. Neon); used instead if set.
    database_url_env: str | None = Field(default=None, validation_alias="DATABASE_URL")

    cors_origins: str = "http://localhost:3000"

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24
    cookie_secure: bool = False

    # AI chat. "ollama" = free local model on this computer; "gemini" = Google's free-tier API
    # (used online, where Ollama isn't available); "claude" = paid Claude API.
    llm_provider: str = "ollama"
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b"
    # Only used when llm_provider is "claude". Empty key = use `ant auth login` or ANTHROPIC_API_KEY.
    anthropic_api_key: str | None = None
    chat_model: str = "claude-opus-5-5"
    # Only used when llm_provider is "gemini". Free key from Google AI Studio.
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"

    # Market prices. n8n sends this token when posting prices; the key is for data.gov.in.
    market_ingest_token: str | None = None
    data_gov_in_api_key: str | None = None

    @property
    def database_url(self) -> str:
        if self.database_url_env:
            # Hosted databases give "postgres://" or "postgresql://"; SQLAlchemy needs the driver name.
            scheme, rest = self.database_url_env.split("://", 1)
            return f"postgresql+psycopg://{rest}"
        return (
            f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


settings = Settings()
