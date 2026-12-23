import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import type { WeatherKind } from "@/lib/api";

// One icon per kind of weather the backend sends, with a colour that suits it.
const ICONS = {
  clear: [Sun, "text-amber-300"],
  "partly-cloudy": [CloudSun, "text-amber-200"],
  cloudy: [Cloud, "text-slate-300"],
  fog: [CloudFog, "text-slate-400"],
  drizzle: [CloudDrizzle, "text-sky-300"],
  rain: [CloudRain, "text-sky-400"],
  snow: [CloudSnow, "text-sky-100"],
  storm: [CloudLightning, "text-violet-300"],
} as const;

export function WeatherIcon({ kind, className = "size-6" }: { kind: WeatherKind; className?: string }) {
  const [Icon, colour] = ICONS[kind] ?? ICONS.cloudy;
  return <Icon aria-hidden className={`${className} ${colour}`} />;
}
