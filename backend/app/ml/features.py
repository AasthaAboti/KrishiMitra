"""The 7 inputs the crop model uses, in a fixed order, matching the Field table columns."""

from pathlib import Path

# (column in our Field table, column in the dataset CSV, label shown to farmers, unit)
FEATURES = [
    ("nitrogen", "N", "Nitrogen", "kg/ha"),
    ("phosphorus", "P", "Phosphorus", "kg/ha"),
    ("potassium", "K", "Potassium", "kg/ha"),
    ("temperature", "temperature", "Temperature", "°C"),
    ("humidity", "humidity", "Humidity", "%"),
    ("ph", "ph", "pH", ""),
    ("rainfall", "rainfall", "Rainfall", "mm"),
]
FEATURE_NAMES = [f[0] for f in FEATURES]
CSV_COLUMNS = [f[1] for f in FEATURES]

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_PATH = BACKEND_DIR / "data" / "raw" / "crop_recommendation.csv"
MODEL_PATH = BACKEND_DIR / "ml_artifacts" / "crop_model.joblib"
METRICS_PATH = BACKEND_DIR / "ml_artifacts" / "crop_model_metrics.json"
