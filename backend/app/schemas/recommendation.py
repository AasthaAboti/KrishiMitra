from pydantic import BaseModel


class Reason(BaseModel):
    feature: str
    label: str
    unit: str
    value: float
    impact: float  # SHAP value: positive = pushed this crop up, negative = pushed it down
    typical_low: float
    typical_high: float


class CropSuggestion(BaseModel):
    crop: str
    confidence: float  # 0..1
    reasons: list[Reason]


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
