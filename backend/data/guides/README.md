# Crop guides (RAG knowledge base)

Short Markdown guides the AI chat searches before answering.

- One file = one document. The first `# Heading` is the title.
- Each `## Section` becomes one searchable chunk.
- A `Source:` line under the title says where the information comes from.
- These starter notes are general guidance for India. Farmers should check
  local advice from their Krishi Vigyan Kendra (KVK) or state agriculture department.

After editing, re-embed with:

    python -m app.rag.ingest
