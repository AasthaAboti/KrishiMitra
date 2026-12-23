import enum
from datetime import datetime

from sqlalchemy import DateTime, Enum, Float, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Role(str, enum.Enum):
    farmer = "farmer"
    agronomist = "agronomist"
    admin = "admin"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    # The name is what the farmer logs in with, so it's unique (ignoring capitals: see below).
    full_name: Mapped[str] = mapped_column(String(120))
    # Only accounts made before login-by-name have an email; it isn't used any more.
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, default=None)
    hashed_password: Mapped[str] = mapped_column(String(255))  # never the real password
    # Farm location for the weather forecast: picked from a place search (village, town or city).
    location_name: Mapped[str | None] = mapped_column(String(160), default=None)
    latitude: Mapped[float | None] = mapped_column(Float, default=None)
    longitude: Mapped[float | None] = mapped_column(Float, default=None)
    role: Mapped[Role] = mapped_column(Enum(Role, name="user_role"), default=Role.farmer)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    __table_args__ = (
        # "Ravi Kumar" and "ravi kumar" are the same login name.
        Index("ix_users_full_name_lower", func.lower(full_name), unique=True),
    )
