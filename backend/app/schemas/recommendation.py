from datetime import date

from pydantic import BaseModel


class Reason(BaseModel):
    feature: str
    label: str
    unit: str
    value: float
    impact: float  # SHAP value: positive = pushed this crop up, negative = pushed it down
    typical_low: float
    typical_high: float


class ProfitForecast(BaseModel):
    """For the whole field. Profit = harvest_q × price − cost. None = we have no reliable figure."""

    area_ha: float
    harvest_q: float | None  # quintals (100 kg), at the all-India average yield
    price: int | None = None  # ₹ per quintal
    price_from: str | None = None  # a state, "India", or "MSP" when there are no mandi prices
    price_date: date | None = None
    cost: int | None  # ₹
    msp: int | None  # ₹ per quintal, government support price
    slow: bool  # trees and vines: a few years before the first full harvest


class CropSuggestion(BaseModel):
    crop: str
    confidence: float  # 0..1
    reasons: list[Reason]
    profit: ProfitForecast


class ModelInfo(BaseModel):
    model_name: str
    trained_at: str
    metrics: dict[str, float]


class RecommendationOut(BaseModel):
    field_id: int
    crops: list[CropSuggestion]
    model: ModelInfo


class ChooseCropIn(BaseModel):
    crop: str | None  # None clears the choice
