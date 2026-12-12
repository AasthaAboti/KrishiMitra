"""Builds the prompt (guides + the farmer's own fields) and streams Claude's answer."""

import json
from collections.abc import AsyncIterator
from functools import lru_cache

import httpx

from app.core.config import settings
from app.models import ChatMessage, Field
from app.rag.retrieve import Hit

SYSTEM_PROMPT = """You are KrishiMitra, a friendly farm advisor for small farmers in India.

How to answer:
- Use simple, short sentences and practical steps. Most farmers read on a phone.
- Write plain text with short dash lists and **bold** for key words. No tables or headings.
- Answer in the SAME language as the farmer's question. An English question gets an English answer.
- Base your answer on the numbered sources in <sources>. Cite them inline like [1] or [2].
- Sources marked "Your field" are the farmer's own saved records; use them to tailor advice
  (soil values, crop, area) instead of asking for numbers you already have.
- If the sources do not cover the question, say so briefly, then give careful general advice
  without a citation.
- For pesticide or chemical doses, give the general approach and tell the farmer to confirm
  the exact product and dose with their local Krishi Vigyan Kendra (KVK) or agriculture officer.
- Sources marked "Mandi prices" are real recent prices in rupees per quintal (100 kg). Always say
  the date, and remind the farmer that prices change daily and differ by mandi.
- Do not invent prices, scheme rules or yields. If you are unsure, say so."""

class MissingCredentials(Exception):
    """No Claude API key or `ant auth login` profile was found."""


class LLMUnavailable(Exception):
    """The chat model can't be reached (Ollama not running, model missing, no Gemini key...)."""


class LLMBusy(Exception):
    """The free-tier limit was hit (too many questions); try again in a bit."""


class LLMFailed(Exception):
    """The chat service returned an error."""


HISTORY_TURNS = 10  # past messages sent back to Claude so follow-up questions make sense


def field_sources(fields: list[Field]) -> list[dict]:
    sources = []
    for f in fields:
        text = (
            f"Field '{f.name}': {f.area_hectares:.2f} ha ({f.length_m:g} m × {f.breadth_m:g} m), "
            f"{f.soil_type or 'unknown'} soil, current crop: {f.crop or 'none (field is empty)'}. "
            f"Soil N {f.nitrogen}, P {f.phosphorus}, K {f.potassium} (kg/ha), pH {f.ph}. "
            f"Climate: {f.temperature} °C, humidity {f.humidity}%, rainfall {f.rainfall} mm."
        )
        sources.append({"type": "field", "title": f"Your field: {f.name}", "heading": None,
                        "source": "Your saved field record", "content": text})
    return sources


def guide_sources(hits: list[Hit]) -> list[dict]:
    return [{"type": "guide", "title": h.title, "heading": h.heading, "source": h.source,
             "content": h.content} for h in hits]


def build_user_turn(question: str, sources: list[dict]) -> str:
    lines = ["<sources>"]
    for n, s in enumerate(sources, start=1):
        label = s["title"] + (f" - {s['heading']}" if s["heading"] else "")
        lines.append(f"[{n}] {label}\n{s['content']}")
    lines.append("</sources>\n")
    lines.append(f"Farmer's question: {question}")
    lines.append("(Answer in the language of the question above. Cite sources like [1].)")
    return "\n\n".join(lines)


def build_messages(history: list[ChatMessage], user_turn: str) -> list[dict]:
    """Past turns (plain text, no old sources) + the new question with fresh sources.

    The API needs the conversation to start with a user turn, and merging same-role
    neighbours keeps it valid if an earlier answer failed and was never saved.
    """
    messages: list[dict] = []
    for m in history:
        if not messages and m.role != "user":
            continue
        if messages and messages[-1]["role"] == m.role:
            messages[-1]["content"] += "\n\n" + m.content
        else:
            messages.append({"role": m.role, "content": m.content})
    if messages and messages[-1]["role"] == "user":
        messages[-1]["content"] += "\n\n" + user_turn
    else:
        messages.append({"role": "user", "content": user_turn})
    return messages


@lru_cache
def _client():
    # Imported only when Claude is used: the library is large and the online server is small.
    import anthropic

    # With no key in .env the SDK falls back to ANTHROPIC_API_KEY or an `ant auth login` profile.
    if settings.anthropic_api_key:
        return anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    return anthropic.AsyncAnthropic()


async def stream_answer(messages: list[dict]) -> AsyncIterator[tuple[str, str]]:
    """Yields ("text", chunk) while the model writes, then ("stop", reason).

    reason is "end_turn", "max_tokens" or "refusal", whichever provider is used.
    """
    stream = {"claude": stream_claude, "gemini": stream_gemini}.get(settings.llm_provider, stream_ollama)
    async for item in stream(messages):
        yield item


def _ollama_client() -> httpx.AsyncClient:
    # No overall timeout: a long answer can take a while; only connecting must be quick.
    return httpx.AsyncClient(base_url=settings.ollama_url,
                             timeout=httpx.Timeout(None, connect=5.0))


async def stream_ollama(messages: list[dict]) -> AsyncIterator[tuple[str, str]]:
    """Free local model via Ollama. It streams one JSON object per line."""
    body = {
        "model": settings.ollama_model,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *messages],
        "stream": True,
        # num_ctx: room for sources + history (the default is too small and silently cuts it).
        "options": {"num_ctx": 8192, "num_predict": 1200, "temperature": 0.3},
    }
    reason = "end_turn"
    try:
        async with _ollama_client() as client:
            async with client.stream("POST", "/api/chat", json=body) as res:
                if res.status_code == 404:
                    raise LLMUnavailable(f"Model {settings.ollama_model} is not downloaded.")
                res.raise_for_status()
                async for line in res.aiter_lines():
                    if not line.strip():
                        continue
                    chunk = json.loads(line)
                    if text := chunk.get("message", {}).get("content"):
                        yield "text", text
                    if chunk.get("done"):
                        reason = "max_tokens" if chunk.get("done_reason") == "length" else "end_turn"
    except httpx.ConnectError as exc:
        raise LLMUnavailable("Ollama is not running.") from exc
    except httpx.HTTPStatusError as exc:
        raise LLMUnavailable(f"Ollama error {exc.response.status_code}.") from exc
    yield "stop", reason


GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_BLOCKED = {"SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"}


def _gemini_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=GEMINI_URL, timeout=httpx.Timeout(120.0, connect=10.0))


async def stream_gemini(messages: list[dict]) -> AsyncIterator[tuple[str, str]]:
    """Google Gemini free tier (used online). Streams Server-Sent Events, one JSON per "data:" line."""
    if not settings.gemini_api_key:
        raise LLMUnavailable("GEMINI_API_KEY is not set.")
    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        # Gemini calls the assistant "model".
        "contents": [{"role": "model" if m["role"] == "assistant" else "user",
                      "parts": [{"text": m["content"]}]} for m in messages],
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 2000},
    }
    reason = "end_turn"
    try:
        async with _gemini_client() as client:
            async with client.stream(
                "POST", f"/models/{settings.gemini_model}:streamGenerateContent",
                params={"alt": "sse"}, headers={"x-goog-api-key": settings.gemini_api_key}, json=body,
            ) as res:
                if res.status_code == 429:
                    raise LLMBusy()
                res.raise_for_status()
                async for line in res.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    chunk = json.loads(line[5:])
                    if chunk.get("promptFeedback", {}).get("blockReason"):
                        reason = "refusal"
                    for cand in chunk.get("candidates", [])[:1]:
                        for part in cand.get("content", {}).get("parts", []):
                            if (text := part.get("text")) and not part.get("thought"):
                                yield "text", text
                        finish = cand.get("finishReason")
                        if finish == "MAX_TOKENS":
                            reason = "max_tokens"
                        elif finish in GEMINI_BLOCKED:
                            reason = "refusal"
    except httpx.ConnectError as exc:
        raise LLMUnavailable("Can't reach Gemini.") from exc
    except httpx.HTTPStatusError as exc:
        raise LLMUnavailable(f"Gemini error {exc.response.status_code}.") from exc
    yield "stop", reason


async def stream_claude(messages: list[dict]) -> AsyncIterator[tuple[str, str]]:
    """Paid Claude API (set LLM_PROVIDER=claude and a key in .env)."""
    import anthropic

    try:
        client = _client()
        stream_ctx = client.beta.messages.stream(
            model=settings.chat_model,
            max_tokens=4000,
            output_config={"effort": "medium"},  # thinking depth; enough for farm Q&A
            # If a safety check declines the request, the API retries on a fallback model.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=SYSTEM_PROMPT,
            messages=messages,
        )
        async with stream_ctx as stream:
            async for event in stream:
                if event.type == "content_block_delta" and event.delta.type == "text_delta":
                    yield "text", event.delta.text
            final = await stream.get_final_message()
    except TypeError as exc:
        # The SDK raises TypeError when it finds no credentials at all.
        if "authentication" in str(exc).lower():
            raise MissingCredentials() from exc
        raise
    # Turned into our own errors, so the chat route never has to import the Claude library.
    except anthropic.AuthenticationError as exc:
        raise MissingCredentials() from exc
    except anthropic.RateLimitError as exc:
        raise LLMBusy() from exc
    except anthropic.APIError as exc:
        raise LLMFailed() from exc
    yield "stop", final.stop_reason or "end_turn"
