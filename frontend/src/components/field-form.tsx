"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldDrawMap } from "@/components/map";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError, type FieldRecord, type FieldValues } from "@/lib/api";
import { approxHectares, type LatLng, toGeoJSON, toLatLngs } from "@/lib/geo";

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

export function FieldForm({ initial }: { initial?: FieldRecord }) {
  const router = useRouter();
  const [points, setPoints] = useState<LatLng[]>(initial ? toLatLngs(initial.boundary) : []);
  const [flyTo, setFlyTo] = useState<LatLng | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function locate() {
    if (!navigator.geolocation) return setError("Your browser can't share location.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setFlyTo([pos.coords.latitude, pos.coords.longitude]),
      () => setError("Couldn't get your location. Zoom to your field on the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (points.length < 3) return setError("Tap at least 3 corners of your field on the map.");
    setError("");
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { name: form.get("name"), boundary: toGeoJSON(points) };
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
          <CardTitle>1. Draw your field</CardTitle>
          <CardDescription>
            Zoom in to your land, then tap each corner of the field in order.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="name">Field name</Label>
            <Input
              id="name"
              name="name"
              required
              maxLength={80}
              placeholder="e.g. North plot"
              defaultValue={initial?.name}
            />
          </div>
          <FieldDrawMap points={points} onAddPoint={(p) => setPoints((ps) => [...ps, p])} flyTo={flyTo} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={locate}>
              Use my location
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!points.length}
              onClick={() => setPoints((ps) => ps.slice(0, -1))}
            >
              Undo corner
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!points.length}
              onClick={() => setPoints([])}
            >
              Clear
            </Button>
            <span className="text-sm text-muted-foreground">
              {points.length} corner{points.length === 1 ? "" : "s"}
              {points.length >= 3 && ` · about ${approxHectares(points).toFixed(2)} ha`}
            </span>
          </div>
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
