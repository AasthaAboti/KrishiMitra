"use client";

import { Check, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";

// The field's name with a pencil: tap it to rename the field without opening the whole form.
export function FieldName({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const pencil = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(name);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function open() {
    setText(name);
    setError("");
    setEditing(true);
  }

  function close() {
    setEditing(false);
    // Put keyboard focus back on the pencil once it is on the page again.
    requestAnimationFrame(() => pencil.current?.focus());
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = text.trim();
    if (!next) return setError("Please type a name.");
    if (next === name) return close();
    setError("");
    setSaving(true);
    try {
      await api(`/fields/${id}/name`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      router.refresh(); // the 3D farm and charts show the name too
      close();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-1">
        <h3 className="min-w-0 text-lg font-semibold break-words">{name}</h3>
        <Button ref={pencil} variant="ghost" size="icon-sm" onClick={open} aria-label={`Rename ${name}`} title="Rename field">
          <Pencil />
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={save} onKeyDown={(e) => e.key === "Escape" && !saving && close()} className="mb-1">
      <div className="flex items-center gap-1">
        <Input autoFocus value={text} maxLength={80} aria-label="Field name" aria-invalid={Boolean(error)} disabled={saving}
          onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} className="bg-black/60" />
        <Button type="submit" size="icon-sm" disabled={saving} aria-label="Save name" title="Save"><Check /></Button>
        <Button type="button" variant="secondary" size="icon-sm" disabled={saving} onClick={close} aria-label="Cancel" title="Cancel"><X /></Button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </form>
  );
}
