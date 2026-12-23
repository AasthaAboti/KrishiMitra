"use client";

import { MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, type Place } from "@/lib/api";

// Type a village, town or city → pick one from the list → it's saved as the farm's place.
export function LocationPicker({ current }: { current: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(!current);
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q")).trim();
    if (q.length < 2) return;
    setBusy(true);
    setError("");
    try {
      setResults(await api<Place[]>(`/weather/places?q=${encodeURIComponent(q)}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server.");
    }
    setBusy(false);
  }

  async function choose(place: Place) {
    setBusy(true);
    try {
      await api("/weather/location", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(place),
      });
      setOpen(false);
      setResults(null);
      router.refresh(); // reload the forecast for the new place
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server.");
    }
    setBusy(false);
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MapPin /> Change place
      </Button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <form onSubmit={search} className="flex gap-2">
        <Input name="q" placeholder="Your village, town or city" minLength={2} required autoFocus={!!current}
          aria-label="Search for your place" />
        <Button type="submit" disabled={busy}>
          <Search /> Search
        </Button>
        {current && (
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        )}
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {results && (results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No place found. Try the nearest town or your district.</p>
      ) : (
        <ul className="overflow-hidden rounded-lg border">
          {results.map((p) => (
            <li key={`${p.latitude},${p.longitude}`} className="border-t first:border-t-0">
              <button type="button" disabled={busy} onClick={() => choose(p)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-secondary">
                <MapPin className="size-4 shrink-0 text-primary" /> {p.name}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
