"""AI chat tests. Claude is replaced by a fake, so these run offline and cost nothing."""

import json
from pathlib import Path

import pytest

from app.rag import chat
from app.rag.ingest import ingest, parse_guide
from tests.test_fields import FIELD, login_as

GUIDE = """# Rice (Paddy)
Source: Test notes

## Fertiliser
Give about 100-120 kg nitrogen per hectare in three split doses.

## Water
Keep 2-5 cm of standing water during most of the crop.
"""


def parse_sse(text: str) -> list[tuple[str, object]]:
    events = []
    for block in text.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


@pytest.fixture
def fake_claude(monkeypatch):
    """Records what we send to Claude and streams back a fixed answer."""
    calls = []

    async def fake_stream(messages):
        calls.append(messages)
        for piece in ["Use 100-120 kg ", "N per hectare [2]."]:
            yield "text", piece
        yield "stop", "end_turn"

    monkeypatch.setattr(chat, "stream_answer", fake_stream)
    return calls


@pytest.fixture
def guides(tmp_path: Path, db):
    (tmp_path / "rice.md").write_text(GUIDE)
    ingest(db, tmp_path)
    yield tmp_path
    for p in tmp_path.glob("*.md"):
        p.unlink()
    ingest(db, tmp_path)  # removes the test documents again


def test_parse_guide_splits_sections(tmp_path):
    path = tmp_path / "rice.md"
    path.write_text(GUIDE)
    guide = parse_guide(path)
    assert guide.title == "Rice (Paddy)"
    assert guide.source == "Test notes"
    assert [h for h, _ in guide.sections] == ["Fertiliser", "Water"]


def test_ingest_skips_unchanged_files(guides, db):
    assert ingest(db, guides) == {"added": 0, "updated": 0, "unchanged": 1, "removed": 0}


def test_chat_needs_login(client):
    assert client.post("/chat", json={"message": "hi"}).status_code == 401


def test_chat_streams_answer_with_sources(client, fake_claude, guides):
    login_as(client, "a@example.com")
    client.post("/fields", json=FIELD)

    r = client.post("/chat", json={"message": "How much nitrogen fertiliser for rice?"})
    assert r.status_code == 200
    events = parse_sse(r.text)

    kind, sources = events[0]
    assert kind == "sources"
    assert sources[0] == {"type": "field", "title": "Your field: North plot",
                          "heading": None, "source": "Your saved field record"}
    assert any(s["title"] == "Rice (Paddy)" and s["heading"] == "Fertiliser" for s in sources)
    assert "".join(d for k, d in events if k == "delta") == "Use 100-120 kg N per hectare [2]."
    assert events[-1][0] == "done"

    # The prompt sent to Claude contains the numbered field record and guide text.
    prompt = fake_claude[0][-1]["content"]
    assert "[1] Your field: North plot" in prompt and "pH 6.5" in prompt
    assert "100-120 kg nitrogen" in prompt


def test_history_is_saved_and_sent_back(client, fake_claude):
    login_as(client, "a@example.com")
    client.post("/chat", json={"message": "first question"})
    client.post("/chat", json={"message": "follow up"})

    history = client.get("/chat/history").json()
    assert [m["role"] for m in history] == ["user", "assistant", "user", "assistant"]
    assert history[0]["content"] == "first question"

    second_call = fake_claude[1]
    assert [m["role"] for m in second_call] == ["user", "assistant", "user"]
    assert second_call[0]["content"] == "first question"  # old turns are plain text


def test_history_is_private_and_clearable(client, fake_claude):
    login_as(client, "a@example.com")
    client.post("/chat", json={"message": "my secret question"})
    login_as(client, "b@example.com")
    assert client.get("/chat/history").json() == []

    login_as(client, "a@example.com")
    client.cookies.clear()
    client.post("/auth/login", data={"username": "a@example.com", "password": "strongpass1"})
    assert len(client.get("/chat/history").json()) == 2
    assert client.delete("/chat/history").status_code == 204
    assert client.get("/chat/history").json() == []


def test_empty_or_long_message_rejected(client):
    login_as(client, "a@example.com")
    assert client.post("/chat", json={"message": ""}).status_code == 422
    assert client.post("/chat", json={"message": "x" * 2001}).status_code == 422


def test_missing_credentials_gives_friendly_error(client, monkeypatch):
    async def no_creds(messages):
        raise chat.MissingCredentials()
        yield  # makes this an async generator

    monkeypatch.setattr(chat, "stream_answer", no_creds)
    login_as(client, "a@example.com")
    events = parse_sse(client.post("/chat", json={"message": "hi"}).text)
    assert events[-1][0] == "error" and "credentials" in events[-1][1]
    # A failed answer is not saved, and the next question still works.
    assert [m["role"] for m in client.get("/chat/history").json()] == ["user"]


def test_build_messages_merges_same_role_turns():
    class M:
        def __init__(self, role, content):
            self.role, self.content = role, content

    msgs = chat.build_messages([M("assistant", "orphan"), M("user", "q1")], "NEW")
    assert msgs == [{"role": "user", "content": "q1\n\nNEW"}]


# --- Ollama (local model) ---

import asyncio  # noqa: E402

import httpx  # noqa: E402


def collect(gen):
    async def run():
        return [item async for item in gen]
    return asyncio.run(run())


def use_fake_ollama(monkeypatch, handler):
    monkeypatch.setattr(chat, "_ollama_client", lambda: httpx.AsyncClient(
        base_url="http://ollama", transport=httpx.MockTransport(handler)))


def test_ollama_streams_text(monkeypatch):
    sent = {}

    def handler(request):
        sent.update(json.loads(request.content))
        lines = [{"message": {"content": "Use "}, "done": False},
                 {"message": {"content": "urea [1]."}, "done": False},
                 {"message": {"content": ""}, "done": True, "done_reason": "stop"}]
        return httpx.Response(200, text="\n".join(json.dumps(x) for x in lines))

    use_fake_ollama(monkeypatch, handler)
    out = collect(chat.stream_ollama([{"role": "user", "content": "q"}]))
    assert out == [("text", "Use "), ("text", "urea [1]."), ("stop", "end_turn")]
    assert sent["messages"][0]["role"] == "system" and sent["stream"] is True


def test_ollama_length_limit_maps_to_max_tokens(monkeypatch):
    use_fake_ollama(monkeypatch, lambda r: httpx.Response(
        200, text=json.dumps({"message": {"content": "x"}, "done": True, "done_reason": "length"})))
    assert collect(chat.stream_ollama([]))[-1] == ("stop", "max_tokens")


def test_ollama_not_running_gives_friendly_error(client, monkeypatch):
    def refuse(request):
        raise httpx.ConnectError("refused")

    use_fake_ollama(monkeypatch, refuse)
    monkeypatch.setattr(chat.settings, "llm_provider", "ollama")
    login_as(client, "a@example.com")
    events = parse_sse(client.post("/chat", json={"message": "hi"}).text)
    assert events[-1] == ("error", "The AI advisor is not running right now. Please try again later.")


def test_ollama_missing_model(monkeypatch):
    use_fake_ollama(monkeypatch, lambda r: httpx.Response(404, text="model not found"))
    with pytest.raises(chat.LLMUnavailable):
        collect(chat.stream_ollama([]))


def use_fake_gemini(monkeypatch, handler):
    monkeypatch.setattr(chat.settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(chat, "_gemini_client", lambda: httpx.AsyncClient(
        base_url="http://gemini", transport=httpx.MockTransport(handler)))


def sse_lines(*chunks):
    return "".join(f"data: {json.dumps(c)}\r\n\r\n" for c in chunks)


def test_gemini_streams_text(monkeypatch):
    sent = {}

    def handler(request):
        sent["body"] = json.loads(request.content)
        sent["key"] = request.headers["x-goog-api-key"]
        return httpx.Response(200, text=sse_lines(
            {"candidates": [{"content": {"parts": [{"text": "Use "}]}}]},
            {"candidates": [{"content": {"parts": [{"text": "urea [1]."}]}, "finishReason": "STOP"}]},
        ))

    use_fake_gemini(monkeypatch, handler)
    out = collect(chat.stream_gemini([{"role": "user", "content": "q"},
                                      {"role": "assistant", "content": "a"},
                                      {"role": "user", "content": "q2"}]))
    assert out == [("text", "Use "), ("text", "urea [1]."), ("stop", "end_turn")]
    assert sent["key"] == "test-key"
    assert [c["role"] for c in sent["body"]["contents"]] == ["user", "model", "user"]
    assert "systemInstruction" in sent["body"]


def test_gemini_stop_reasons(monkeypatch):
    use_fake_gemini(monkeypatch, lambda r: httpx.Response(200, text=sse_lines(
        {"candidates": [{"content": {"parts": [{"text": "x"}]}, "finishReason": "MAX_TOKENS"}]})))
    assert collect(chat.stream_gemini([]))[-1] == ("stop", "max_tokens")
    use_fake_gemini(monkeypatch, lambda r: httpx.Response(200, text=sse_lines(
        {"candidates": [{"finishReason": "SAFETY"}]})))
    assert collect(chat.stream_gemini([]))[-1] == ("stop", "refusal")


def test_gemini_rate_limit_gives_busy_message(client, monkeypatch):
    use_fake_gemini(monkeypatch, lambda r: httpx.Response(429, text="{}"))
    monkeypatch.setattr(chat.settings, "llm_provider", "gemini")
    login_as(client, "a@example.com")
    events = parse_sse(client.post("/chat", json={"message": "hi"}).text)
    assert events[-1] == ("error", "The AI is busy right now. Please try again in a minute.")


def test_gemini_without_key_is_unavailable(monkeypatch):
    monkeypatch.setattr(chat.settings, "gemini_api_key", None)
    with pytest.raises(chat.LLMUnavailable):
        collect(chat.stream_gemini([]))
