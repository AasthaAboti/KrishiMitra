from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Field(Base):
    """One field (plot of land): its size, soil type, soil test values, climate and crop."""

    __tablename__ = "fields"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(80))

    # --- Size (the farmer measures or paces it out; no map needed) ---
    length_m: Mapped[float] = mapped_column(Float)
    breadth_m: Mapped[float] = mapped_column(Float)
    area_hectares: Mapped[float] = mapped_column(Float)  # length × breadth, calculated by the server
    soil_type: Mapped[str | None] = mapped_column(String(20), default=None)  # alluvial, black, red…

    # --- Old map shape (fields drawn on the map before sizes were typed in); not used any more ---
    boundary: Mapped[dict | None] = mapped_column(JSONB, default=None)
    center_lat: Mapped[float | None] = mapped_column(Float, default=None)
    center_lng: Mapped[float | None] = mapped_column(Float, default=None)

    # --- Soil (from a soil test card) ---
    nitrogen: Mapped[float] = mapped_column(Float)  # N, kg/ha
    phosphorus: Mapped[float] = mapped_column(Float)  # P, kg/ha
    potassium: Mapped[float] = mapped_column(Float)  # K, kg/ha
    ph: Mapped[float] = mapped_column(Float)

    # --- Climate (season averages) ---
    temperature: Mapped[float] = mapped_column(Float)  # °C
    humidity: Mapped[float] = mapped_column(Float)  # %
    rainfall: Mapped[float] = mapped_column(Float)  # mm

    # --- Crop growing in the field: set when adding the field (already sown) or from crop advice.
    #     Empty = the field is empty, waiting for the farmer to choose. ---
    crop: Mapped[str | None] = mapped_column(String(40), default=None)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
