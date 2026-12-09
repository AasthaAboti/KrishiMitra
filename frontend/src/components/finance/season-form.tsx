"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError, type FieldRecord } from "@/lib/api";
import { cropName } from "@/lib/crops";
import { SEASON_TYPES, type SeasonDetail } from "@/lib/finance";

const select = "h-9 w-full rounded-md border bg-transparent px-2 text-sm";

// Guess the current season from today's month, so most farmers can just press "Create".
function currentSeason() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const type = m >= 6 && m <= 9 ? "kharif" : m >= 3 && m <= 5 ? "zaid" : "rabi";
  const year = type === "rabi" && m <= 2 ? now.getFullYear() - 1 : now.getFullYear();
  return { type, year, today: now.toISOString().slice(0, 10) };
}

export function SeasonForm({ fields }: { fields: FieldRecord[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fieldId, setFieldId] = useState(fields[0]?.id ? String(fields[0].id) : "");
  const guess = currentSeason();
  const field = fields.find((f) => String(f.id) === fieldId);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const area = String(f.get("area_hectares") || "");
    try {
      const season = await api<SeasonDetail>("/seasons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          season_type: f.get("season_type"),
          year: Number(f.get("year")),
          crop: f.get("crop"),
          field_id: fieldId ? Number(fieldId) : null,
          area_hectares: area ? Number(area) : null,
          start_date: f.get("start_date"),
        }),
      });
      router.push(`/finance/${season.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the season.");
      setBusy(false);
    }
  }

  if (!open) return <Button onClick={() => setOpen(true)}>+ New season</Button>;

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
      <div className="grid gap-2">
        <Label htmlFor="season_type">Season</Label>
        <select id="season_type" name="season_type" defaultValue={guess.type} className={select}>
          {Object.entries(SEASON_TYPES).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="year">Year</Label>
        <Input id="year" name="year" type="number" min={2000} max={2100} required defaultValue={guess.year} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="start_date">Start date</Label>
        <Input id="start_date" name="start_date" type="date" required defaultValue={guess.today} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="field_id">Field</Label>
        <select id="field_id" value={fieldId} onChange={(e) => setFieldId(e.target.value)} className={select}>
          {fields.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
          <option value="">No field / other land</option>
        </select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="crop">Crop</Label>
        {/* key: reset the default crop when the field changes */}
        <Input id="crop" name="crop" required maxLength={40} key={fieldId}
          defaultValue={field?.crop ? cropName(field.crop) : ""} placeholder="e.g. Wheat" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="area_hectares">
          Area (ha) <span className="text-muted-foreground">{field ? "· blank = whole field" : "· optional"}</span>
        </Label>
        <Input id="area_hectares" name="area_hectares" type="number" step="0.001" min="0.001" max="1000"
          placeholder={field ? String(field.area_hectares) : "e.g. 1.5"} />
      </div>
      {error && <p className="text-sm text-destructive sm:col-span-3">{error}</p>}
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create season"}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
