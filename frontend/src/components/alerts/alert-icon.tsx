import { CloudLightning, CloudRainWind, CloudSnow, Snowflake, ThermometerSun, Wind } from "lucide-react";
import type { WeatherAlert } from "@/lib/api";

const ICONS = { "heavy-rain": CloudRainWind, snow: CloudSnow, storm: CloudLightning, heat: ThermometerSun, frost: Snowflake, wind: Wind };

// Amber for a warning, red for severe.
export function AlertIcon({ alert }: { alert: WeatherAlert }) {
  const Icon = ICONS[alert.kind];
  const colour = alert.level === "severe" ? "bg-red-500/15 text-red-300" : "bg-amber-500/15 text-amber-300";
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${colour}`}>
      <Icon aria-hidden className="size-5" />
    </span>
  );
}
