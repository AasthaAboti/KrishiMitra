import { CircleCheck, Droplets, Sun, TriangleAlert, Umbrella, Wind } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/weather/location-picker";
import { WeatherIcon } from "@/components/weather/weather-icon";
import type { Weather } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

const TIP_ICONS = {
  rain: [Umbrella, "text-sky-300"],
  warning: [TriangleAlert, "text-amber-300"],
  wind: [Wind, "text-slate-300"],
  dry: [Sun, "text-amber-200"],
  good: [CircleCheck, "text-primary"],
} as const;

const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

async function Forecast() {
  if (!(await getCurrentUser())) redirect("/login");
  const w = await backendGet<Weather>("/weather");

  if (!w) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        The weather service isn&apos;t responding right now. Please try again in a few minutes.
      </p>
    );
  }

  if (!w.location || !w.now) {
    return (
      <section className="flex max-w-xl flex-col gap-3 rounded-2xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Where is your farm?</h2>
        <p className="text-sm text-muted-foreground">
          Search for your village or nearest town to see its weather for the next 7 days.
        </p>
        <LocationPicker current={null} />
      </section>
    );
  }

  const { now } = w;
  return (
    <>
      {/* Right now */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-4">
          <WeatherIcon kind={now.kind} className="size-14" />
          <div>
            <p className="text-sm text-muted-foreground">Now in {w.location.name}</p>
            <p className="text-4xl font-bold">{Math.round(now.temperature)}°C</p>
            <p className="text-sm">{now.label}</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-6 text-sm">
          <div>
            <dt className="text-muted-foreground">Humidity</dt>
            <dd className="text-lg font-medium">{Math.round(now.humidity)}%</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Wind</dt>
            <dd className="text-lg font-medium">{Math.round(now.wind_kmh)} km/h</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Rain now</dt>
            <dd className="text-lg font-medium">{now.rain_mm} mm</dd>
          </div>
        </dl>
        <LocationPicker current={w.location.name} />
      </section>

      {/* What it means for farm work */}
      {w.tips.length > 0 && (
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-3 font-semibold">For your farm this week</h2>
          <ul className="flex flex-col gap-2">
            {w.tips.map((t) => {
              const [Icon, colour] = TIP_ICONS[t.kind] ?? TIP_ICONS.good;
              return (
                <li key={t.text} className="flex gap-3 text-sm">
                  <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${colour}`} />
                  {t.text}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Next 7 days */}
      <section>
        <h2 className="mb-3 font-semibold">Next 7 days</h2>
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-4 lg:grid-cols-7">
          {w.days.map((d) => (
            <li key={d.date} className="flex flex-col items-center gap-1 bg-card p-4 text-center">
              <p className="font-medium">{d.name}</p>
              <p className="text-xs text-muted-foreground">{shortDate(d.date)}</p>
              <WeatherIcon kind={d.kind} className="my-1 size-8" />
              <p className="text-xs text-muted-foreground">{d.label}</p>
              <p className="text-sm">
                <span className="font-semibold">{Math.round(d.temp_max)}°</span>{" "}
                <span className="text-muted-foreground">{Math.round(d.temp_min)}°</span>
              </p>
              <p className="flex items-center gap-1 text-xs text-sky-300" title="Chance of rain and amount">
                <Droplets aria-hidden className="size-3" /> {d.rain_chance}%
                {d.rain_mm > 0 && <span className="text-muted-foreground"> · {d.rain_mm} mm</span>}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function WeatherPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
        <h1 className="mt-2 text-3xl font-bold text-primary">Weather</h1>
        <p className="text-sm text-muted-foreground">
          Forecast for your farm from Open-Meteo, updated every 30 minutes.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading weather…</p>}>
        <Forecast />
      </Suspense>
    </main>
  );
}
