"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError, type FieldRecord, type FieldValues } from "@/lib/api";
import { CROP_LIST, SOIL_TYPES } from "@/lib/crops";

// One entry per number input: name, label, unit, allowed range, and a typical example.
const SOIL: NumberSpec[] = [
  { name: "nitrogen", label: "Nitrogen (N)", unit: "kg/ha", min: 0, max: 500, step: 1, eg: "90" },
  { name: "phosphorus", label: "Phosphorus (P)", unit: "kg/ha", min: 0, max: 500, step: 1, eg: "42" },
  { name: "potassium", label: "Potassium (K)", unit: "kg/ha", min: 0, max: 1000, step: 1, eg: "43" },
  { name: "ph", label: "pH", unit: "", min: 3, max: 11, step: 0.1, eg: "6.5" },
];
const CLIMATE: NumberSpec[] = [
  { name: "temperature", label: "Temperature", unit: "°C", min: -10, max: 55, step: 0.1, eg: "25" },
  { name: "humidity", label: "Humidity", unit: "%", min: 0, max: 100, step: 1, eg: "80" },
  { name: "rainfall", label: "Rainfall", unit: "mm", min: 0, max: 5000, step: 1, eg: "200" },
];
type NumberSpec = {
  name: keyof FieldValues;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  eg: string;
};

function NumberInputs({ specs, initial }: { specs: NumberSpec[]; initial?: FieldRecord }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {specs.map((s) => (
        <div key={s.name} className="grid gap-2">
          <Label htmlFor={s.name}>
            {s.label} {s.unit && <span className="text-muted-foreground">({s.unit})</span>}
          </Label>
          <Input
            id={s.name}
            name={s.name}
            type="number"
            inputMode="decimal"
            required
            min={s.min}
            max={s.max}
            step={s.step}
            placeholder={`e.g. ${s.eg}`}
            defaultValue={initial?.[s.name]}
          />
        </div>
      ))}
    </div>
  );
}

const FEET = 0.3048; // metres in one foot
const selectClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

// Big tappable choice (used for "empty / already sown").
function Choice({ checked, onChange, title, note }: { checked: boolean; onChange: () => void; title: string; note: string }) {
  return (
    <label className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 transition-colors ${checked ? "border-primary bg-primary/10" : "hover:bg-muted/50"}`}>
      <span className="flex items-center gap-2 font-medium">
        <input type="radio" name="planted" checked={checked} onChange={onChange} className="accent-[var(--primary)]" />
        {title}
      </span>
      <span className="pl-6 text-xs text-muted-foreground">{note}</span>
    </label>
  );
}

export function FieldForm({ initial }: { initial?: FieldRecord }) {
  const router = useRouter();
  const [unit, setUnit] = useState<"m" | "ft">("m");
  // Sizes are typed in the chosen unit; the server always gets metres.
  const [length, setLength] = useState(initial ? String(initial.length_m) : "");
  const [breadth, setBreadth] = useState(initial ? String(initial.breadth_m) : "");
  const [planted, setPlanted] = useState(Boolean(initial?.crop));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const toMetres = (v: string) => Number(v) * (unit === "ft" ? FEET : 1);
  const areaHa = Number(length) > 0 && Number(breadth) > 0 ? (toMetres(length) * toMetres(breadth)) / 10_000 : null;

  function switchUnit(next: "m" | "ft") {
    if (next === unit) return;
    // Keep the same real size when switching units.
    const convert = (v: string) => (v ? String(Math.round((Number(v) * (next === "ft" ? 1 / FEET : FEET)) * 10) / 10) : v);
    setLength(convert(length));
    setBreadth(convert(breadth));
    setUnit(next);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      name: form.get("name"),
      length_m: Math.round(toMetres(length) * 10) / 10,
      breadth_m: Math.round(toMetres(breadth) * 10) / 10,
      soil_type: form.get("soil_type"),
      crop: planted ? form.get("crop") : null,
    };
    for (const s of [...SOIL, ...CLIMATE]) body[s.name] = Number(form.get(s.name));

    try {
      await api(initial ? `/fields/${initial.id}` : "/fields", {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>1. About your field</CardTitle>
          <CardDescription>Pace it out or take the size from your land papers. It doesn&apos;t need to be exact.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="name">Field name</Label>
            <Input id="name" name="name" required maxLength={80} placeholder="e.g. Rice field" defaultValue={initial?.name} />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-2 sm:max-w-md">
              <span className="text-sm font-medium">Size</span>
              {/* metres / feet switch */}
              <div className="flex rounded-full border p-0.5 text-xs" role="group" aria-label="Unit">
                {(["m", "ft"] as const).map((u) => (
                  <button key={u} type="button" onClick={() => switchUnit(u)} aria-pressed={unit === u}
                    className="rounded-full px-3 py-1 text-muted-foreground aria-pressed:bg-secondary aria-pressed:text-foreground">
                    {u === "m" ? "Metres" : "Feet"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:max-w-md">
              <div className="grid gap-2">
                <Label htmlFor="length">Length <span className="text-muted-foreground">({unit})</span></Label>
                <Input id="length" type="number" inputMode="decimal" required min={0.1} step={0.1}
                  placeholder={unit === "m" ? "e.g. 120" : "e.g. 400"} value={length} onChange={(e) => setLength(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="breadth">Breadth <span className="text-muted-foreground">({unit})</span></Label>
                <Input id="breadth" type="number" inputMode="decimal" required min={0.1} step={0.1}
                  placeholder={unit === "m" ? "e.g. 80" : "e.g. 260"} value={breadth} onChange={(e) => setBreadth(e.target.value)} />
              </div>
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {areaHa ? <>Area: <span className="font-medium text-foreground">{areaHa.toFixed(2)} ha</span> · {(areaHa * 2.471).toFixed(2)} acres</> : "Area is worked out from length × breadth."}
            </p>
          </div>

          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="soil_type">Soil type</Label>
            <select id="soil_type" name="soil_type" required defaultValue={initial?.soil_type ?? ""} className={selectClass}>
              <option value="" disabled>Choose…</option>
              {Object.entries(SOIL_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Is anything planted in this field?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice checked={!planted} onChange={() => setPlanted(false)} title="No, it's empty"
                note="Get crop advice next, then choose what to grow." />
              <Choice checked={planted} onChange={() => setPlanted(true)} title="Yes, seeds are sown"
                note="Tell us which crop is growing." />
            </div>
            {planted && (
              <div className="mt-2 grid gap-2 sm:max-w-xs">
                <Label htmlFor="crop">Which crop?</Label>
                <select id="crop" name="crop" required defaultValue={initial?.crop ?? ""} className={selectClass}>
                  <option value="" disabled>Choose…</option>
                  {CROP_LIST.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
              </div>
            )}
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Soil details</CardTitle>
          <CardDescription>Copy these from your Soil Health Card.</CardDescription>
        </CardHeader>
        <CardContent>
          <NumberInputs specs={SOIL} initial={initial} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Climate</CardTitle>
          <CardDescription>
            Average values for the growing season. Not sure? The examples are typical for a
            kharif season.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NumberInputs specs={CLIMATE} initial={initial} />
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : initial ? "Save changes" : "Save field"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/dashboard")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
