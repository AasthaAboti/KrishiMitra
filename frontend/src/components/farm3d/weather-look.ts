// Turns the forecast into how the 3D farm should look. Plain functions, no three.js.

import type { Weather, WeatherKind } from "@/lib/api";

export type WeatherView = { key: string; tab: string; kind: WeatherKind; summary: string; look: Look };

export type Look = {
  clouds: number; // how many clouds, 0..1
  cloudColor: string;
  sky: string;
  sunny: boolean; // the sun can be seen
  haze: string; // colour the ground fades into at the horizon
  hazeStart: number; // 1 = normal; smaller = thicker fog
  sun: number; // sunlight strength, 1 = full sun
  rain: number; // 0..1
  snow: number; // 0..1
  storm: boolean; // lightning
  white: number; // frost or snow lying on the ground, crops and roofs, 0..1
  slant: number; // how much the wind tilts the rain
};

const BLUE = { sky: "#9fcbea", sunny: true, haze: "#c6dfee", hazeStart: 1, cloudColor: "#ffffff" };

const LOOKS: Record<WeatherKind, Omit<Look, "white" | "slant">> = {
  clear: { ...BLUE, clouds: 0, sun: 1, rain: 0, snow: 0, storm: false },
  "partly-cloudy": { ...BLUE, clouds: 0.45, sun: 0.85, rain: 0, snow: 0, storm: false },
  cloudy: { sunny: false, clouds: 1, cloudColor: "#dfe4e8", sky: "#b9c4cc", haze: "#c3ccd2", hazeStart: 1, sun: 0.4, rain: 0, snow: 0, storm: false },
  fog: { sunny: false, clouds: 0, cloudColor: "#d8dcdc", sky: "#d3d8d8", haze: "#d3d8d8", hazeStart: 0.42, sun: 0.3, rain: 0, snow: 0, storm: false },
  drizzle: { sunny: false, clouds: 1, cloudColor: "#c3cbd1", sky: "#a3b0b9", haze: "#aeb9c0", hazeStart: 0.85, sun: 0.3, rain: 0.3, snow: 0, storm: false },
  rain: { sunny: false, clouds: 1, cloudColor: "#98a3ac", sky: "#84929d", haze: "#8f9ca6", hazeStart: 0.7, sun: 0.2, rain: 0.65, snow: 0, storm: false },
  snow: { sunny: false, clouds: 1, cloudColor: "#d9e0e6", sky: "#bcc8d2", haze: "#cdd6dd", hazeStart: 0.7, sun: 0.35, rain: 0, snow: 0.8, storm: false },
  storm: { sunny: false, clouds: 1, cloudColor: "#626d78", sky: "#535f6b", haze: "#66727d", hazeStart: 0.65, sun: 0.12, rain: 1, snow: 0, storm: true },
};

const FROST_AT = 4; // °C at night: the same limit as the frost alert

export function lookFor(kind: WeatherKind, coldest: number, windKmh: number, rainMm = 0): Look {
  const base = LOOKS[kind] ?? LOOKS.cloudy;
  return {
    ...base,
    rain: base.rain ? Math.min(1, base.rain + rainMm / 150) : 0, // 50 mm (heavy rain) looks close to full
    white: kind === "snow" ? 0.95 : coldest <= FROST_AT ? 0.38 : 0,
    slant: Math.min(0.6, windKmh / 80),
  };
}

export const DEFAULT_LOOK = lookFor("clear", 20, 0);

/** "Now" and the next 7 days, ready for the day buttons. Empty until the farmer sets their place. */
export function weatherViews(weather: Weather | null): WeatherView[] {
  if (!weather?.location || !weather.now) return [];
  const { now, days } = weather;
  const frosty = (white: number, kind: WeatherKind) => (white && kind !== "snow" ? ", frost" : "");
  const nowLook = lookFor(now.kind, now.temperature, now.wind_kmh);
  return [
    { key: "now", tab: "Now", kind: now.kind, look: nowLook,
      summary: `Now: ${now.label}${frosty(nowLook.white, now.kind)}, ${Math.round(now.temperature)}°C` },
    ...days.map((d) => {
      const look = lookFor(d.kind, d.temp_min, d.wind_max, d.rain_mm);
      return {
        key: d.date, tab: d.name === "Today" ? "Today" : d.name === "Tomorrow" ? "Tmrw" : d.name.slice(0, 3), kind: d.kind, look,
        summary: `${d.name}: ${d.label}${look.white && d.kind !== "snow" ? ", frost at night" : ""}, ${Math.round(d.temp_max)}° / ${Math.round(d.temp_min)}°C`
          + (d.rain_mm > 0 ? `, ${d.rain_mm} mm` : ""),
      };
    }),
  ];
}
