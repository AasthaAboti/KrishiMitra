from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class WeatherAlert(Base):
    """One dangerous weather event coming to a farmer's place (e.g. frost, 24 to 26 December).

    Only the facts are stored; the words are written when it's shown, so "tomorrow" stays right.
    """

    __tablename__ = "weather_alerts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20))  # heavy-rain, snow, storm, heat, frost, wind
    level: Mapped[str] = mapped_column(String(10))  # warning or severe
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    value: Mapped[float] = mapped_column(Float)  # the worst day's mm, °C or km/h
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
