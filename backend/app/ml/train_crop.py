"""Train the crop recommendation model.

Run from the backend folder:  .venv/bin/python -m app.ml.train_crop
"""

import hashlib
import json
from datetime import datetime, timezone

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, top_k_accuracy_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from xgboost import XGBClassifier

from app.ml.features import CSV_COLUMNS, DATA_PATH, FEATURE_NAMES, METRICS_PATH, MODEL_PATH

SEED = 42  # fixed, so every run gives the same result


def load_data():
    df = pd.read_csv(DATA_PATH)
    X = df[CSV_COLUMNS].to_numpy(dtype=float)
    classes = sorted(df["label"].unique())  # 22 crop names, alphabetical
    y = df["label"].map({c: i for i, c in enumerate(classes)}).to_numpy()  # crop name -> 0..21
    return df, X, y, classes


def candidates():
    return {
        "random_forest": RandomForestClassifier(n_estimators=300, random_state=SEED, n_jobs=-1),
        # n_jobs=1: on small cloud build machines (a slice of a CPU) many threads fight each
        # other and training took ~2 hours; one thread takes a few seconds per fit.
        "xgboost": XGBClassifier(
            n_estimators=300, max_depth=6, learning_rate=0.1, random_state=SEED, n_jobs=1
        ),
    }


def crop_ranges(df: pd.DataFrame) -> dict:
    """Typical range (10th–90th percentile) of each input for each crop, to explain results."""
    ranges = {}
    for crop, group in df.groupby("label"):
        ranges[crop] = {
            name: [round(float(group[col].quantile(0.1)), 1), round(float(group[col].quantile(0.9)), 1)]
            for name, col in zip(FEATURE_NAMES, CSV_COLUMNS)
        }
    return ranges


def main():
    df, X, y, classes = load_data()
    # Hold back 20% the models never see during training, to test them honestly.
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=SEED
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)

    results = {}
    for name, model in candidates().items():
        cv_scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="accuracy")
        model.fit(X_train, y_train)
        proba = model.predict_proba(X_test)
        results[name] = {
            "cv_accuracy_mean": round(float(cv_scores.mean()), 4),
            "cv_accuracy_std": round(float(cv_scores.std()), 4),
            "test_accuracy": round(float(accuracy_score(y_test, proba.argmax(axis=1))), 4),
            "test_top3_accuracy": round(float(top_k_accuracy_score(y_test, proba, k=3)), 4),
        }
        print(f"{name:14s} {results[name]}")

    # We ship XGBoost. Random Forest scores about the same here (both get the right crop in the
    # top 3 every time), but XGBoost can explain its own answers (built-in SHAP) without the
    # shap / scikit-learn / pandas libraries, so the server fits in 512 MB. Both scores are kept.
    best = "xgboost"
    print(f"\nShipping: {best}. Refitting on all {len(y)} rows…")
    final_model = candidates()[best].fit(X, y)
    # Saved in XGBoost's own format (bytes), so loading it never needs scikit-learn.
    booster_bytes = bytes(final_model.get_booster().save_raw(raw_format="ubj"))

    artifact = {
        "booster": booster_bytes,
        "model_name": best,
        "classes": classes,
        "features": FEATURE_NAMES,
        "crop_ranges": crop_ranges(df),
        "metrics": results,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "data_sha256": hashlib.sha256(DATA_PATH.read_bytes()).hexdigest(),
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, MODEL_PATH)
    # Small, human-readable summary that we DO commit to Git (the model file itself is not).
    summary = {k: v for k, v in artifact.items() if k not in ("booster", "crop_ranges")}
    METRICS_PATH.write_text(json.dumps(summary, indent=2) + "\n")
    print(f"Saved {MODEL_PATH.name} ({MODEL_PATH.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
