# Import every model here so Alembic can see all tables.
from app.models.field import Field
from app.models.knowledge import ChatMessage, DocChunk, Document
from app.models.market import MarketPrice
from app.models.user import Role, User

__all__ = ["ChatMessage", "DocChunk", "Document", "Field", "MarketPrice", "Role", "User"]
