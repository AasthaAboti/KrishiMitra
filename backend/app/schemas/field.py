from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Main soil types of India (the farmer picks one; it's shown back to them and given to the advisor).
SoilType = Literal["alluvial", "black", "red", "laterite", "sandy", "clay", "loamy"]


class FieldName(BaseModel):
    """Just the name: used on its own to rename a field."""

    name: str = Field(min_length=1, max_length=80)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name can't be empty")
        return v


class FieldIn(FieldName):
    """What the field form sends. Ranges catch typos (e.g. pH 65 instead of 6.5)."""

    # Size in metres: easy to pace out or read from land papers.
    length_m: float = Field(gt=0, le=10_000)
    breadth_m: float = Field(gt=0, le=10_000)
    soil_type: SoilType
    # Already sown? Which crop. Empty (None) = the field is empty.
    crop: str | None = Field(default=None, max_length=40)

    nitrogen: float = Field(ge=0, le=500, description="N, kg/ha")
    phosphorus: float = Field(ge=0, le=500, description="P, kg/ha")
    potassium: float = Field(ge=0, le=1000, description="K, kg/ha")
    ph: float = Field(ge=3, le=11)

    temperature: float = Field(ge=-10, le=55, description="°C")
    humidity: float = Field(ge=0, le=100, description="%")
    rainfall: float = Field(ge=0, le=5000, description="mm")

    @field_validator("crop")
    @classmethod
    def empty_crop_is_none(cls, v: str | None) -> str | None:
        return v.strip().lower() or None if v else None


class FieldOut(FieldIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    soil_type: SoilType | None  # fields added before soil types existed may not have one
    area_hectares: float
    created_at: datetime
    updated_at: datetime
