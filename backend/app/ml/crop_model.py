"""Loads the trained crop model and turns a field's values into top-3 crops with reasons."""

from functools import lru_cache

import joblib
import numpy as np
import shap

from app.ml.features import FEATURES, MODEL_PATH


class ModelNotTrained(RuntimeError):
    pass


@lru_cache(maxsize=1)  # load the model file once, then reuse it for every request
def _load():
    if not MODEL_PATH.exists():
        raise ModelNotTrained("Run: .venv/bin/python -m app.ml.train_crop")
    artifact = joblib.load(MODEL_PATH)
    explainer = shap.TreeExplainer(artifact["model"])
    return artifact, explainer


def model_info() -> dict:
    artifact, _ = _load()
    return {
        "model_name": artifact["model_name"],
        "trained_at": artifact["trained_at"],
        "metrics": artifact["metrics"][artifact["model_name"]],
    }


def known_crops() -> list[str]:
    artifact, _ = _load()
    return artifact["classes"]


def _shap_for_row(explainer, x: np.ndarray) -> np.ndarray:
    """SHAP values as a (features, classes) array, whatever shape the shap version returns."""
    values = explainer.shap_values(x)
    if isinstance(values, list):  # older shap: one (1, features) array per class
        return np.stack([v[0] for v in values], axis=-1)
    return values[0]  # newer shap: (1, features, classes)


def recommend(values: dict, top_k: int = 3, reasons_per_crop: int = 3) -> list[dict]:
    """values: {"nitrogen": 90, ..., "rainfall": 200}. Returns the top crops, best first."""
    artifact, explainer = _load()
    x = np.array([[float(values[name]) for name, *_ in FEATURES]])

    proba = artifact["model"].predict_proba(x)[0]
    shap_values = _shap_for_row(explainer, x)  # how much each input pushed each crop up/down
    top = np.argsort(proba)[::-1][:top_k]

    results = []
    for class_idx in top:
        crop = artifact["classes"][class_idx]
        contributions = shap_values[:, class_idx]
        order = np.argsort(np.abs(contributions))[::-1][:reasons_per_crop]
        reasons = []
        for i in order:
            name, _, label, unit = FEATURES[i]
            low, high = artifact["crop_ranges"][crop][name]
            reasons.append(
                {
                    "feature": name,
                    "label": label,
                    "unit": unit,
                    "value": float(x[0, i]),
                    "impact": round(float(contributions[i]), 4),  # + helps, - hurts
                    "typical_low": low,  # where this crop usually grows
                    "typical_high": high,
                }
            )
        results.append(
            {"crop": crop, "confidence": round(float(proba[class_idx]), 4), "reasons": reasons}
        )
    return results
