# syntax=docker/dockerfile:1
# KrishiMitra backend (FastAPI) image.
# Build:  docker build -t krishimitra-backend ./backend
# Always x86-64 (amd64): some ML packages only ship Linux builds for it, and most cloud servers use it.
# On an Apple Silicon Mac Docker runs it through emulation (slower to build, fine to run).
FROM --platform=linux/amd64 python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    PIP_RETRIES=10 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/app/.cache/huggingface

WORKDIR /app

# Python packages: the exact versions in requirements.lock (no PyTorch: the chat's search model
# runs on ONNX Runtime). If vendor/ was filled by scripts/prefetch-for-docker.sh, install from there
# (no internet needed); otherwise download. vendor/ is only mounted, never copied in.
COPY requirements.lock .
RUN --mount=type=bind,source=vendor,target=/vendor \
    if ls /vendor/wheels/*.whl >/dev/null 2>&1; then \
      pip install --no-index --find-links /vendor/wheels -r requirements.lock; \
    else \
      pip install -r requirements.lock; \
    fi

# Only what the app needs (not tests, local data or the vendor/ cache).
COPY alembic.ini docker-entrypoint.sh ./
COPY alembic ./alembic
COPY app ./app
COPY data/guides ./data/guides

# The chat's search model (ONNX), so the first chat question isn't slow (from vendor/ if prefetched).
RUN --mount=type=bind,source=vendor,target=/vendor \
    if [ -d /vendor/huggingface/hub ]; then mkdir -p "$HF_HOME" && cp -r /vendor/huggingface/hub "$HF_HOME/"; fi && \
    python -c "from app.rag.embeddings import warm_up; warm_up()"

# Get the crop dataset (checked against its known fingerprint) and train the crop model.
ADD --checksum=sha256:808e1d84a544647f1ab2fdae04f434b1842692d6be09eee18a5c2d43eb78d77c \
    https://raw.githubusercontent.com/Gladiator07/Harvestify/master/Data-processed/crop_recommendation.csv \
    data/raw/crop_recommendation.csv
# Then remove the libraries only training needs: XGBoost loads scikit-learn and pandas whenever
# they're installed, and without them the running server fits in a 512 MB free plan.
RUN OMP_NUM_THREADS=1 python -m app.ml.train_crop && \
    pip uninstall -y scikit-learn pandas shap numba llvmlite && \
    JWT_SECRET=build-check python -c "import sys, xgboost, app.main; bad = {'sklearn', 'pandas', 'shap'} & set(sys.modules); assert not bad, bad"

# Run as a normal user, not root.
RUN useradd --create-home --uid 1000 app && chown -R app:app /app
USER app

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
