"""Turns text into 384-number vectors so similar meanings end up close together.

Model: sentence-transformers/all-MiniLM-L6-v2, run with ONNX Runtime (a small engine that only
runs trained models) instead of PyTorch: same vectors, about 5× less memory, so the backend fits
a small free server. Steps: split text into tokens → model → average the token vectors → scale
to length 1 (so cosine distance works well), exactly what sentence-transformers does for this model.
"""

from functools import lru_cache

import numpy as np

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"  # pinned, so the vectors never change silently
MAX_TOKENS = 256  # this model's limit; longer text is cut, as sentence-transformers does


def _file(name: str) -> str:
    from huggingface_hub import hf_hub_download

    return hf_hub_download(MODEL_NAME, name, revision=REVISION)


@lru_cache
def _tokenizer():
    from tokenizers import Tokenizer

    tok = Tokenizer.from_file(_file("tokenizer.json"))
    tok.enable_truncation(max_length=MAX_TOKENS)
    tok.enable_padding()
    return tok


@lru_cache
def _session():
    import onnxruntime as ort

    opts = ort.SessionOptions()
    # One thread that sleeps when idle: the free server has only a slice of a CPU, and extra
    # threads would spin and fight over it.
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    # Don't keep a big reserved memory pool between calls: the free server has only 512 MB.
    opts.enable_cpu_mem_arena = False
    return ort.InferenceSession(_file("onnx/model.onnx"), opts, providers=["CPUExecutionProvider"])


def warm_up() -> None:
    """Download (first time only) and load the model, so the first chat question isn't slow."""
    embed(["warm up"])


def embed(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    batch = _tokenizer().encode_batch(texts)
    ids = np.array([e.ids for e in batch], dtype=np.int64)
    mask = np.array([e.attention_mask for e in batch], dtype=np.int64)
    tokens = _session().run(
        None, {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)}
    )[0]  # (texts, tokens, 384)
    # Average only the real tokens (not the padding), then scale each vector to length 1.
    weights = mask[:, :, None].astype(np.float32)
    mean = (tokens * weights).sum(axis=1) / np.clip(weights.sum(axis=1), 1e-9, None)
    vectors = mean / np.clip(np.linalg.norm(mean, axis=1, keepdims=True), 1e-12, None)
    return vectors.tolist()


def embed_one(text: str) -> list[float]:
    return embed([text])[0]
