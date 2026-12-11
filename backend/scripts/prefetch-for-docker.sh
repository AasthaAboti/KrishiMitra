#!/bin/bash
# Optional: download everything the backend image needs on THIS computer first, into backend/vendor/.
# The Docker build then installs from that folder instead of the internet. Useful when Docker's own
# network is slow. Without it the build simply downloads online. Run from the backend folder:
#   bash scripts/prefetch-for-docker.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PIP=(.venv/bin/pip download --dest vendor/wheels --only-binary=:all: --python-version 3.12 --implementation cp
     --platform manylinux_2_28_x86_64 --platform manylinux_2_17_x86_64 --platform manylinux2014_x86_64
     --platform manylinux_2_5_x86_64 --platform manylinux1_x86_64 --platform linux_x86_64 --platform any)

# 1. Python packages for Linux x86-64 (CPU-only torch, then the exact versions in requirements.lock).
"${PIP[@]}" torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu --extra-index-url https://pypi.org/simple
"${PIP[@]}" -r <(grep -v '^#' requirements.lock)
find vendor/wheels -name 'torch-*.whl' ! -name '*+cpu*' -delete   # drop the big GPU build if pip fetched it
# pip skips 'sys_platform == "linux"' lines when run on a Mac, so fetch those explicitly.
"${PIP[@]}" --no-deps $(grep 'sys_platform == "linux"' requirements.lock | grep -v '^#' | cut -d';' -f1)
rm -f vendor/wheels/xgboost-[0-9]*.whl   # the Linux image uses xgboost-cpu instead

# 2. The chat's embedding model.
HF_HOME="$PWD/vendor/huggingface" .venv/bin/python -c \
  "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')"
echo "Done: $(du -sh vendor | cut -f1) in backend/vendor/"
