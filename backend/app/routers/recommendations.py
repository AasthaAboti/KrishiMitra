from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.forecast.profit import forecast
from app.ml import crop_model
from app.ml.features import FEATURE_NAMES
from app.models.user import User
from app.routers.fields import get_own_field
from app.schemas.field import FieldOut
from app.schemas.recommendation import ChooseCropIn, RecommendationOut

router = APIRouter(prefix="/fields", tags=["recommendations"])


def _model_or_503():
    try:
        return crop_model.model_info()
    except crop_model.ModelNotTrained:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Crop model isn't trained yet. Try again later."
        )


@router.get("/{field_id}/recommendations", response_model=RecommendationOut)
def recommend_for_field(
    field_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    field = get_own_field(field_id, user, db)
    info = _model_or_503()
    values = {name: getattr(field, name) for name in FEATURE_NAMES}
    crops = [{**c, "profit": forecast(db, c["crop"], field.area_hectares, user.location_name)}
             for c in crop_model.recommend(values)]
    return {"field_id": field.id, "crops": crops, "model": info}


@router.put("/{field_id}/crop", response_model=FieldOut)
def choose_crop(
    field_id: int,
    data: ChooseCropIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    field = get_own_field(field_id, user, db)
    if data.crop is not None:
        _model_or_503()
        if data.crop not in crop_model.known_crops():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown crop")
    field.crop = data.crop
    db.commit()
    db.refresh(field)
    return field
