from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.geo import polygon_area_m2, ring_center
from app.database import get_db
from app.models.field import Field
from app.models.user import User
from app.schemas.field import FieldIn, FieldOut

router = APIRouter(prefix="/fields", tags=["fields"])

MAX_AREA_HA = 1000  # bigger than any real smallholding; stops accidental country-sized shapes


def _apply(field: Field, data: FieldIn) -> None:
    """Copy form values onto the row and recalculate area and center from the shape."""
    ring = data.boundary.coordinates[0]
    area_ha = polygon_area_m2(ring) / 10_000
    if area_ha < 0.001:  # 10 m²
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Field is too small")
    if area_ha > MAX_AREA_HA:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, f"Field is larger than {MAX_AREA_HA} ha"
        )
    for key, value in data.model_dump(exclude={"boundary"}).items():
        setattr(field, key, value)
    field.boundary = data.boundary.model_dump()
    field.area_hectares = round(area_ha, 3)
    field.center_lat, field.center_lng = ring_center(ring)


def _get_own_field(field_id: int, user: User, db: Session) -> Field:
    field = db.get(Field, field_id)
    # 404 (not 403) for someone else's field, so nobody can probe which IDs exist.
    if field is None or field.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Field not found")
    return field


@router.get("", response_model=list[FieldOut])
def list_fields(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Field).where(Field.owner_id == user.id).order_by(Field.id)).all()


@router.post("", response_model=FieldOut, status_code=status.HTTP_201_CREATED)
def create_field(
    data: FieldIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    field = Field(owner_id=user.id)
    _apply(field, data)
    db.add(field)
    db.commit()
    db.refresh(field)
    return field


@router.get("/{field_id}", response_model=FieldOut)
def get_field(field_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_own_field(field_id, user, db)


@router.put("/{field_id}", response_model=FieldOut)
def update_field(
    field_id: int,
    data: FieldIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    field = _get_own_field(field_id, user, db)
    _apply(field, data)
    db.commit()
    db.refresh(field)
    return field


@router.delete("/{field_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_field(
    field_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    db.delete(_get_own_field(field_id, user, db))
    db.commit()
