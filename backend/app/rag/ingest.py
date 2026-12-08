"""Read Markdown guides, split them into sections, embed them and store them in pgvector.

Run with:  python -m app.rag.ingest
"""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import DocChunk, Document
from app.rag.embeddings import embed

GUIDES_DIR = Path(__file__).resolve().parents[2] / "data" / "guides"


@dataclass
class ParsedGuide:
    slug: str
    title: str
    source: str
    sections: list[tuple[str, str]]  # (heading, text)
    sha256: str


def parse_guide(path: Path) -> ParsedGuide:
    raw = path.read_text(encoding="utf-8")
    title_match = re.search(r"^# (.+)$", raw, re.MULTILINE)
    source_match = re.search(r"^Source: (.+)$", raw, re.MULTILINE)
    sections = []
    # Split on "## Heading" lines; each part becomes one chunk.
    for part in re.split(r"^## ", raw, flags=re.MULTILINE)[1:]:
        heading, _, body = part.partition("\n")
        if body.strip():
            sections.append((heading.strip(), " ".join(body.split())))
    return ParsedGuide(
        slug=path.stem,
        title=title_match.group(1).strip() if title_match else path.stem,
        source=source_match.group(1).strip() if source_match else "Unknown",
        sections=sections,
        sha256=hashlib.sha256(raw.encode()).hexdigest(),
    )


def ingest(db: Session, guides_dir: Path = GUIDES_DIR) -> dict[str, int]:
    paths = sorted(p for p in guides_dir.glob("*.md") if p.name != "README.md")
    stats = {"added": 0, "updated": 0, "unchanged": 0, "removed": 0}

    for path in paths:
        guide = parse_guide(path)
        doc = db.scalar(select(Document).where(Document.slug == guide.slug))
        if doc and doc.content_sha256 == guide.sha256:
            stats["unchanged"] += 1
            continue
        if doc:
            db.execute(delete(DocChunk).where(DocChunk.document_id == doc.id))
            stats["updated"] += 1
        else:
            doc = Document(slug=guide.slug)
            db.add(doc)
            stats["added"] += 1
        doc.title, doc.source, doc.content_sha256 = guide.title, guide.source, guide.sha256
        db.flush()  # gives doc an id

        # Put the title + heading in the embedded text so "rice fertiliser" matches well.
        texts = [f"{guide.title} - {h}: {t}" for h, t in guide.sections]
        for i, ((heading, text), vector) in enumerate(zip(guide.sections, embed(texts))):
            db.add(DocChunk(document_id=doc.id, chunk_index=i, heading=heading,
                            content=text, embedding=vector))

    # Guides whose file was deleted are removed (chunks go with them via CASCADE).
    slugs = {p.stem for p in paths}
    for doc in db.scalars(select(Document)):
        if doc.slug not in slugs:
            db.delete(doc)
            stats["removed"] += 1

    db.commit()
    return stats


if __name__ == "__main__":
    with SessionLocal() as session:
        print(ingest(session))
