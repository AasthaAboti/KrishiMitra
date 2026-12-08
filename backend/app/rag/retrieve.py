"""Find the guide sections whose meaning is closest to a question."""

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DocChunk, Document
from app.rag.embeddings import embed_one

# Cosine distance: 0 = same meaning, 1 = unrelated. Above this a chunk is noise.
MAX_DISTANCE = 0.65


@dataclass
class Hit:
    title: str
    heading: str
    source: str
    content: str
    distance: float


def search(db: Session, question: str, k: int = 4) -> list[Hit]:
    vector = embed_one(question)
    distance = DocChunk.embedding.cosine_distance(vector).label("distance")
    rows = db.execute(
        select(Document.title, DocChunk.heading, Document.source, DocChunk.content, distance)
        .join(Document, Document.id == DocChunk.document_id)
        .order_by(distance)
        .limit(k)
    ).all()
    return [Hit(*row) for row in rows if row.distance <= MAX_DISTANCE]
