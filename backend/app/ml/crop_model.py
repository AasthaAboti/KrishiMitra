"""Loads the trained crop model and turns a field's values into top-3 crops with reasons.

Uses only XGBoost at run time: its predict(pred_contribs=True) gives exact SHAP values (the same
TreeSHAP maths as the shap library), so the server doesn't need shap, scikit-learn or pandas.
"""

from functools import lru_cache

import joblib
import numpy as np

from app.ml.features import FEATURES, MODEL_PATH


class ModelNotTrained(RuntimeError):
    pass


@lru_cache(maxsize=1)  # load the model file once, then reuse it for every request
def _load():
    if not MODEL_PATH.exists():
        raise ModelNotTrained("Run: .venv/bin/python -m app.ml.train_crop")
    artifact = joblib.load(MODEL_PATH)
    if "booster" not in artifact:  # an old model file from before the switch to XGBoost
        raise ModelNotTrained("Old model file. Run: .venv/bin/python -m app.ml.train_crop")
    import xgboost as xgb

    booster = xgb.Booster()
    booster.load_model(bytearray(artifact["booster"]))
    booster.set_param({"nthread": 1})  # one request at a time is plenty on a small server
    return artifact, booster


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


def _predict(booster, x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Crop probabilities (classes,) and SHAP values (features, classes) for one row."""
    import xgboost as xgb

    data = xgb.DMatrix(x)
    proba = booster.predict(data)[0]
    # (classes, features + 1): the last column is the base value, not a feature.
    contribs = booster.predict(data, pred_contribs=True)[0]
    return proba, contribs[:, :-1].T


def recommend(values: dict, top_k: int = 3, reasons_per_crop: int = 3) -> list[dict]:
    """values: {"nitrogen": 90, ..., "rainfall": 200}. Returns the top crops, best first."""
    artifact, booster = _load()
    x = np.array([[float(values[name]) for name, *_ in FEATURES]])

    proba, shap_values = _predict(booster, x)  # shap_values: how much each input pushed each crop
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
