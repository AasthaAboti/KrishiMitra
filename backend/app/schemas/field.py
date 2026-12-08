from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_CORNERS = 200


class Polygon(BaseModel):
    """GeoJSON Polygon. Coordinates are [lng, lat] (GeoJSON order), outer ring only."""

    type: Literal["Polygon"]
    coordinates: list[list[list[float]]]

    @field_validator("coordinates")
    @classmethod
    def check_ring(cls, v: list[list[list[float]]]) -> list[list[list[float]]]:
        if len(v) != 1:
            raise ValueError("Field must be one shape with no holes")
        ring = v[0]
        if any(len(p) != 2 for p in ring):
            raise ValueError("Each point must be [longitude, latitude]")
        if ring and ring[0] != ring[-1]:
            ring = ring + [ring[0]]  # close the shape if the client didn't
        if len(set(map(tuple, ring[:-1]))) < 3:
            raise ValueError("Draw at least 3 corners")
        if len(ring) - 1 > MAX_CORNERS:
            raise ValueError(f"At most {MAX_CORNERS} corners")
        for lng, lat in ring:
            if not (-180 <= lng <= 180 and -90 <= lat <= 90):
                raise ValueError("Point is outside the map")
        return [ring]


class FieldIn(BaseModel):
    """What the farm setup form sends. Ranges catch typos (e.g. pH 65 instead of 6.5)."""

    name: str = Field(min_length=1, max_length=80)
    boundary: Polygon

    nitrogen: float = Field(ge=0, le=500, description="N, kg/ha")
    phosphorus: float = Field(ge=0, le=500, description="P, kg/ha")
    potassium: float = Field(ge=0, le=1000, description="K, kg/ha")
    ph: float = Field(ge=3, le=11)

    temperature: float = Field(ge=-10, le=55, description="°C")
    humidity: float = Field(ge=0, le=100, description="%")
    rainfall: float = Field(ge=0, le=5000, description="mm")

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name can't be empty")
        return v


class FieldOut(FieldIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    crop: str | None
    area_hectares: float
    center_lat: float
    center_lng: float
    created_at: datetime
    updated_at: datetime
