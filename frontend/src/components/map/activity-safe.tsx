"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useMap } from "react-leaflet";

/**
 * Next.js 16 keeps visited pages alive but hidden (React <Activity>) and re-runs their effects
 * when you come back. A Leaflet map can't be restarted in the same box, so we change a key
 * whenever the page is hidden: coming back builds a fresh map instead.
 * Usage: <MapContainer key={useFreshMapKey()} ...>
 */
export function useFreshMapKey(): number {
  const [generation, setGeneration] = useState(0);
  useLayoutEffect(() => () => setGeneration((g) => g + 1), []);
  return generation;
}

/** A map built while hidden thinks it is 0×0 pixels; re-measure once it is on screen. */
export function FixSizeOnShow() {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
  }, [map]);
  return null;
}
