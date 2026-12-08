from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Field(Base):
    """One field (plot of land) drawn by a farmer on the map, with its soil and climate values."""

    __tablename__ = "fields"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(80))

    # --- Location ---
    # GeoJSON Polygon: {"type": "Polygon", "coordinates": [[[lng, lat], ...]]}
    boundary: Mapped[dict] = mapped_column(JSONB)
    area_hectares: Mapped[float] = mapped_column(Float)  # calculated by the server
    center_lat: Mapped[float] = mapped_column(Float)
    center_lng: Mapped[float] = mapped_column(Float)

    # --- Soil (from a soil test card) ---
    nitrogen: Mapped[float] = mapped_column(Float)  # N, kg/ha
    phosphorus: Mapped[float] = mapped_column(Float)  # P, kg/ha
    potassium: Mapped[float] = mapped_column(Float)  # K, kg/ha
    ph: Mapped[float] = mapped_column(Float)

    # --- Climate (season averages) ---
    temperature: Mapped[float] = mapped_column(Float)  # °C
    humidity: Mapped[float] = mapped_column(Float)  # %
    rainfall: Mapped[float] = mapped_column(Float)  # mm

    # --- Crop the farmer picked (from the recommendations), empty until chosen ---
    crop: Mapped[str | None] = mapped_column(String(40), default=None)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
