from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models import User, WeatherAlert
from app.weather import client
from app.weather.alerts import describe_alert, sync_alerts
from app.weather.days import read_days

router = APIRouter(prefix="/alerts", tags=["alerts"])

INDIA = timezone(timedelta(hours=5, minutes=30))


class AlertOut(BaseModel):
    id: int
    kind: str
    level: str
    title: str
    detail: str | None
    advice: str
    start_date: date
    end_date: date
    read: bool


class AlertsOut(BaseModel):
    location: str | None  # None until the farmer picks their place
    unread: int
    alerts: list[AlertOut]


@router.get("", response_model=AlertsOut)
def list_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Checks the newest forecast, then returns the alerts still ahead: severe first, then soonest."""
    if user.latitude is None or user.longitude is None:
        return AlertsOut(location=None, unread=0, alerts=[])
    today = datetime.now(INDIA).date()
    try:
        today, days = read_days(client.forecast(user.latitude, user.longitude))
        sync_alerts(db, user, [d.model_dump() for d in days])
    except client.WeatherUnavailable:
        pass  # show the alerts we already have

    rows = db.scalars(select(WeatherAlert).where(
        WeatherAlert.user_id == user.id, WeatherAlert.end_date >= today)).all()
    rows = sorted(rows, key=lambda a: (a.level != "severe", a.start_date, a.id))
    alerts = [AlertOut(id=a.id, kind=a.kind, level=a.level, start_date=a.start_date, end_date=a.end_date,
                       read=a.read_at is not None, **describe_alert(a, today)) for a in rows]
    return AlertsOut(location=user.location_name, unread=sum(not a.read for a in alerts), alerts=alerts)


@router.post("/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(update(WeatherAlert).where(
        WeatherAlert.user_id == user.id, WeatherAlert.read_at.is_(None)).values(read_at=func.now()))
    db.commit()
