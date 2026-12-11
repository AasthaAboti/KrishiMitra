import json

import anthropic
from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field as PydField
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.market.context import market_sources
from app.database import SessionLocal, get_db
from app.models import ChatMessage, Field, User
from app.rag import chat
from app.rag.chat import LLMBusy, LLMUnavailable, MissingCredentials
from app.rag.retrieve import search

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatIn(BaseModel):
    message: str = PydField(min_length=1, max_length=2000)


class SourceOut(BaseModel):
    type: str
    title: str
    heading: str | None
    source: str


class ChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    sources: list[SourceOut] | None

    model_config = {"from_attributes": True}


def sse(event: str, data) -> str:
    """One Server-Sent Event: the browser reads these one by one as they arrive."""
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@router.get("/history", response_model=list[ChatMessageOut])
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(ChatMessage).where(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.id.desc()).limit(100)
    ).all()
    return list(reversed(rows))


@router.delete("/history", status_code=204)
def clear_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(delete(ChatMessage).where(ChatMessage.user_id == user.id))
    db.commit()


@router.post("")
async def ask(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    question = body.message.strip()
    if not question:
        raise HTTPException(422, "Message is empty")

    # 1. Gather context: the farmer's fields, recent mandi prices (if asked) and guide sections.
    fields = db.scalars(select(Field).where(Field.owner_id == user.id).order_by(Field.id)).all()
    hits = await run_in_threadpool(search, db, question)  # embedding is CPU work
    sources = (chat.field_sources(fields) + market_sources(db, question, fields)
               + chat.guide_sources(hits))
    public_sources = [{k: s[k] for k in ("type", "title", "heading", "source")} for s in sources]

    past = db.scalars(
        select(ChatMessage).where(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.id.desc()).limit(chat.HISTORY_TURNS)
    ).all()
    messages = chat.build_messages(list(reversed(past)), chat.build_user_turn(question, sources))

    db.add(ChatMessage(user_id=user.id, role="user", content=question))
    db.commit()
    user_id = user.id

    # 2. Stream the answer. The request's DB session is closed by now, so saving uses its own.
    async def events():
        yield sse("sources", public_sources)
        parts: list[str] = []
        try:
            async for kind, value in chat.stream_answer(messages):
                if kind == "text":
                    parts.append(value)
                    yield sse("delta", value)
                elif value == "refusal":
                    yield sse("error", "Sorry, I can't help with that question.")
                    return
                elif value == "max_tokens":
                    parts.append("\n\n(Answer cut short.)")
                    yield sse("delta", "\n\n(Answer cut short.)")
        except (anthropic.AuthenticationError, MissingCredentials):
            yield sse("error", "The AI service is not set up yet (missing Claude credentials).")
            return
        except LLMUnavailable:
            yield sse("error", "The AI advisor is not running right now. Please try again later.")
            return
        except (anthropic.RateLimitError, LLMBusy):
            yield sse("error", "The AI is busy right now. Please try again in a minute.")
            return
        except anthropic.APIError:
            yield sse("error", "The AI service had a problem. Please try again.")
            return

        answer = "".join(parts).strip()
        with SessionLocal() as s:
            s.add(ChatMessage(user_id=user_id, role="assistant", content=answer,
                              sources=public_sources))
            s.commit()
        yield sse("done", {})

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
