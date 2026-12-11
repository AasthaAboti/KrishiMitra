"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api, type ChatMessage, type ChatSource } from "@/lib/api";

type Msg = Omit<ChatMessage, "id"> & { id: number | string; error?: string };

const EXAMPLES = [
  "Which fertiliser should I give my field?",
  "How do I control fall armyworm in maize?",
  "My soil is acidic. What should I do?",
];

// Shows **bold** text and turns citations like [2] into small badges.
function AnswerText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[\d+\])/g);
  return (
    <p className="whitespace-pre-wrap leading-relaxed">
      {parts.map((part, i) =>
        /^\*\*[^*]+\*\*$/.test(part) ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : /^\[\d+\]$/.test(part) ? (
          <sup key={i} className="mx-0.5 rounded bg-primary/15 px-1 text-[10px] font-semibold text-primary">
            {part.slice(1, -1)}
          </sup>
        ) : (
          part
        ),
      )}
    </p>
  );
}

function Sources({ sources }: { sources: ChatSource[] }) {
  if (!sources.length) return null;
  return (
    <details className="mt-2 text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none">Sources ({sources.length})</summary>
      <ol className="mt-1 space-y-0.5 pl-1">
        {sources.map((s, i) => (
          <li key={i}>
            <span className="font-semibold text-primary">[{i + 1}]</span>{" "}
            {s.type === "field" ? "🌾 " : s.type === "market" ? "💰 " : "📘 "}
            {s.title}
            {s.heading && ` – ${s.heading}`}
            <span className="opacity-70"> · {s.source}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

// Reads Server-Sent Events ("event: x\ndata: {...}\n\n") from a streaming response.
async function* readEvents(res: Response) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    let end;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const event = block.match(/^event: (.*)$/m)?.[1];
      const data = block.match(/^data: (.*)$/m)?.[1];
      if (event && data) yield { event, data: JSON.parse(data) };
    }
  }
}

export function ChatPanel({ initial }: { initial: ChatMessage[] }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  function updateLast(change: (m: Msg) => Msg) {
    setMessages((all) => [...all.slice(0, -1), change(all[all.length - 1])]);
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setInput("");
    const stamp = Date.now();
    setMessages((all) => [
      ...all,
      { id: `u${stamp}`, role: "user", content: question, sources: null },
      { id: `a${stamp}`, role: "assistant", content: "", sources: null },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      if (!res.ok || !res.body) throw new Error(res.status === 401 ? "Please log in again." : "Could not reach the advisor.");
      for await (const { event, data } of readEvents(res)) {
        if (event === "sources") updateLast((m) => ({ ...m, sources: data }));
        else if (event === "delta") updateLast((m) => ({ ...m, content: m.content + data }));
        else if (event === "error") updateLast((m) => ({ ...m, error: data }));
      }
    } catch (e) {
      updateLast((m) => ({ ...m, error: e instanceof Error ? e.message : "Something went wrong." }));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api("/chat/history", { method: "DELETE" });
    setMessages([]);
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-1 flex-col gap-3">
        {messages.length === 0 && (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            <p className="mb-3">Ask anything about your crops, soil or fields. Try:</p>
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((q) => (
                <Button key={q} variant="outline" size="sm" onClick={() => send(q)}>
                  {q}
                </Button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-primary-foreground">
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          ) : (
            <div key={m.id} className="mr-auto max-w-[90%] rounded-2xl rounded-bl-sm border bg-card px-4 py-3 text-sm">
              {m.content ? (
                <AnswerText text={m.content} />
              ) : (
                !m.error && <p className="animate-pulse text-muted-foreground">Thinking…</p>
              )}
              {m.error && <p className="text-destructive">{m.error}</p>}
              {m.content && m.sources && <Sources sources={m.sources} />}
            </div>
          ),
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="sticky bottom-0 flex items-end gap-2 border-t bg-background pt-3 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder="Type your question… (Enter to send)"
          aria-label="Your question"
          className="flex-1 resize-none rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex flex-col gap-1">
          <Button type="submit" disabled={busy || !input.trim()}>
            {busy ? "…" : "Send"}
          </Button>
          {messages.length > 0 && (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={clear}>
              Clear
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
