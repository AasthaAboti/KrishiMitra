"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { CATEGORIES, type Entry, rupees, shortDate } from "@/lib/finance";
import { EntryForm } from "./entry-form";

export function EntryList({ seasonId, entries }: { seasonId: number; entries: Entry[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<number | null>(null);

  async function remove(id: number) {
    // Small, easy-to-re-add rows: a plain confirm is enough here.
    if (!confirm("Delete this entry?")) return;
    await api(`/seasons/${seasonId}/entries/${id}`, { method: "DELETE" });
    router.refresh();
  }

  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No entries yet. Add your first expense above.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {[...entries].reverse().map((e) =>
        editing === e.id ? (
          <li key={e.id} className="p-2">
            <EntryForm seasonId={seasonId} entry={e} onDone={() => setEditing(null)} />
          </li>
        ) : (
          <li key={e.id} className="flex items-center gap-3 p-3 text-sm">
            <span className="w-24 shrink-0 text-xs text-muted-foreground">{shortDate(e.entry_date)}</span>
            <span className="flex-1">
              {CATEGORIES[e.kind][e.category] ?? e.category}
              {e.quantity_quintals && <span className="text-muted-foreground"> · {e.quantity_quintals} q</span>}
              {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
            </span>
            <span className={`font-semibold ${e.kind === "income" ? "text-green-700" : ""}`}>
              {e.kind === "income" ? "+" : "−"}{rupees(e.amount)}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setEditing(e.id)}>Edit</Button>
            <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(e.id)}>Delete</Button>
          </li>
        ),
      )}
    </ul>
  );
}
