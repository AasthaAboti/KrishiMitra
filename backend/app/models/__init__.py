# Import every model here so Alembic can see all tables.
from app.models.alert import WeatherAlert
from app.models.field import Field
from app.models.finance import Entry, EntryKind, Season, SeasonType
from app.models.knowledge import ChatMessage, DocChunk, Document
from app.models.market import MarketPrice
from app.models.user import Role, User

__all__ = ["ChatMessage", "DocChunk", "Document", "Entry", "EntryKind", "Field", "MarketPrice", "Role", "Season", "SeasonType", "User", "WeatherAlert"]
