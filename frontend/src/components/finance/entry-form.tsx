"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, type Entry, type EntryKind } from "@/lib/finance";

const select = "h-9 w-full rounded-md border bg-transparent px-2 text-sm";

// Add a new entry, or edit one when `entry` is given.
export function EntryForm({ seasonId, entry, onDone }: { seasonId: number; entry?: Entry; onDone?: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? "expense");
  const [category, setCategory] = useState(entry?.category ?? "seed");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  function switchKind(k: EntryKind) {
    setKind(k);
    setCategory(k === "expense" ? "seed" : "crop_sale");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const qty = String(f.get("quantity_quintals") || "");
    setBusy(true);
    setError(null);
    try {
      await api(`/seasons/${seasonId}/entries${entry ? `/${entry.id}` : ""}`, {
        method: entry ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          category,
          amount: Number(f.get("amount")),
          entry_date: f.get("entry_date"),
          quantity_quintals: category === "crop_sale" && qty ? Number(qty) : null,
          note: f.get("note") ?? "",
        }),
      });
      if (!entry) form.reset();
      router.refresh(); // reload totals and charts from the server
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  // @container: columns follow the form's own width, since it also appears in a narrow list when editing.
  return (
    <div className="@container">
    <form onSubmit={submit} className="grid gap-3 rounded-lg border p-4 @xl:grid-cols-6">
      <div className="flex gap-1 @xl:col-span-6" role="group" aria-label="Type">
        {(["expense", "income"] as const).map((k) => (
          <Button key={k} type="button" size="sm" variant={kind === k ? "default" : "outline"} onClick={() => switchKind(k)}>
            {k === "expense" ? "− Expense" : "+ Income"}
          </Button>
        ))}
      </div>
      <div className="grid gap-1.5 @xl:col-span-2">
        <Label htmlFor={`category-${entry?.id ?? "new"}`}>Category</Label>
        <select id={`category-${entry?.id ?? "new"}`} value={category} onChange={(e) => setCategory(e.target.value)} className={select}>
          {Object.entries(CATEGORIES[kind]).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`amount-${entry?.id ?? "new"}`}>Amount (₹)</Label>
        <Input id={`amount-${entry?.id ?? "new"}`} name="amount" type="number" inputMode="numeric" min={1} max={10000000}
          step={1} required defaultValue={entry?.amount} placeholder="e.g. 2500" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`date-${entry?.id ?? "new"}`}>Date</Label>
        <Input id={`date-${entry?.id ?? "new"}`} name="entry_date" type="date" required defaultValue={entry?.entry_date ?? today} />
      </div>
      {category === "crop_sale" ? (
        <div className="grid gap-1.5 @xl:col-span-2">
          <Label htmlFor={`qty-${entry?.id ?? "new"}`}>
            Quantity sold <span className="text-muted-foreground">(quintals, optional)</span>
          </Label>
          <Input id={`qty-${entry?.id ?? "new"}`} name="quantity_quintals" type="number" step="0.01" min="0.01"
            defaultValue={entry?.quantity_quintals ?? undefined} placeholder="e.g. 25" />
        </div>
      ) : (
        <div className="hidden @xl:col-span-2 @xl:block" />
      )}
      <div className="grid gap-1.5 @xl:col-span-4">
        <Label htmlFor={`note-${entry?.id ?? "new"}`}>Note <span className="text-muted-foreground">(optional)</span></Label>
        <Input id={`note-${entry?.id ?? "new"}`} name="note" maxLength={200} defaultValue={entry?.note}
          placeholder={kind === "expense" ? "e.g. 2 bags DAP" : "e.g. sold at Indore mandi"} />
      </div>
      <div className="flex items-end gap-2 @xl:col-span-2">
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : entry ? "Save" : "Add"}</Button>
        {onDone && <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>}
      </div>
      {error && <p className="text-sm text-destructive @xl:col-span-6">{error}</p>}
    </form>
    </div>
  );
}
