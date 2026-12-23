import { ArrowUpRight, Droplets, MapPin } from "lucide-react";
import Link from "next/link";
import type { Weather } from "@/lib/api";
import { WeatherIcon } from "./weather-icon";

// Dashboard summary: weather now, the next 4 days and this week's top farm tip.
export function WeatherStrip({ weather }: { weather: Weather }) {
  if (!weather.location || !weather.now) {
    return (
      <Link href="/weather"
        className="flex items-center gap-3 rounded-2xl border border-dashed bg-card/60 p-4 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
        <MapPin className="size-4 text-primary" />
        Set your farm&apos;s place to see the weather and farm tips here.
        <ArrowUpRight className="ml-auto size-4" />
      </Link>
    );
  }

  const { now, location } = weather;
  const tip = weather.tips[0];
  return (
    <Link href="/weather"
      className="group grid items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/30 md:grid-cols-[auto_1fr_auto]">
      <div className="flex items-center gap-3">
        <WeatherIcon kind={now.kind} className="size-10" />
        <div>
          <p className="text-2xl font-semibold">{Math.round(now.temperature)}°C</p>
          <p className="text-xs text-muted-foreground">
            {now.label} · {location.name.split(",")[0]}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <ul className="flex gap-4">
          {weather.days.slice(1, 5).map((d) => (
            <li key={d.date} className="flex flex-col items-center gap-0.5 text-xs">
              <span className="text-muted-foreground">{d.name === "Tomorrow" ? "Tmrw" : d.name.slice(0, 3)}</span>
              <WeatherIcon kind={d.kind} className="size-5" />
              <span>{Math.round(d.temp_max)}°</span>
              <span className="flex items-center gap-0.5 text-sky-300">
                <Droplets aria-hidden className="size-2.5" />{d.rain_chance}%
              </span>
            </li>
          ))}
        </ul>
        {tip && <p className="text-sm md:border-l md:pl-6">{tip.text}</p>}
      </div>

      <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground group-hover:text-foreground">
        Full forecast <ArrowUpRight className="size-3.5" />
      </span>
    </Link>
  );
}
