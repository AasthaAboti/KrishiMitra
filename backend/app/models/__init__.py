# Import every model here so Alembic can see all tables.
from app.models.field import Field
from app.models.knowledge import ChatMessage, DocChunk, Document
from app.models.user import Role, User

__all__ = ["ChatMessage", "DocChunk", "Document", "Field", "Role", "User"]
