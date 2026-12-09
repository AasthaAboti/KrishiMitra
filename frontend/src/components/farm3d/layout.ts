// Turns map shapes ([lng, lat]) into flat 3D coordinates (x east, z south) in scene units.
// Pure functions, no three.js, so they are easy to reason about and test.

export type XZ = [number, number];

export type PlotShape = { id: number; ring: XZ[]; center: XZ; size: number };

const M_PER_DEG_LAT = 110_540;
const M_PER_DEG_LNG_AT_EQUATOR = 111_320;
export const SCENE_SIZE = 20; // the whole farm fits in about 20×20 units

/** Lay out every field relative to the farm's middle, keeping true positions and sizes. */
export function layoutFields(fields: { id: number; boundary: { coordinates: number[][][] } }[]): PlotShape[] {
  const all = fields.flatMap((f) => f.boundary.coordinates[0]);
  if (!all.length) return [];
  const lng0 = all.reduce((s, p) => s + p[0], 0) / all.length;
  const lat0 = all.reduce((s, p) => s + p[1], 0) / all.length;
  const mPerLng = M_PER_DEG_LNG_AT_EQUATOR * Math.cos((lat0 * Math.PI) / 180);

  // Metres from the middle; north is -z so the view matches a map from the south.
  const toMetres = ([lng, lat]: number[]): XZ => [(lng - lng0) * mPerLng, -(lat - lat0) * M_PER_DEG_LAT];
  const metreRings = fields.map((f) => f.boundary.coordinates[0].slice(0, -1).map(toMetres));

  const xs = metreRings.flat().map((p) => p[0]);
  const zs = metreRings.flat().map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 1);
  const scale = SCENE_SIZE / span;

  return fields.map((f, i) => {
    const ring = metreRings[i].map(([x, z]) => [x * scale, z * scale] as XZ);
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const rx = ring.map((p) => p[0]);
    const rz = ring.map((p) => p[1]);
    const size = Math.max(Math.max(...rx) - Math.min(...rx), Math.max(...rz) - Math.min(...rz));
    return { id: f.id, ring, center: [cx, cz], size };
  });
}

/** Ray casting: is the point inside the polygon? */
export function insidePolygon([x, z]: XZ, ring: XZ[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Evenly spaced planting spots inside the field (a slightly jittered grid), at most `max`. */
export function plantSpots(ring: XZ[], spacing: number, max = 500): XZ[] {
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  // Widen the spacing if a big field would need too many plants.
  const area = (maxX - minX) * (maxZ - minZ);
  const step = Math.max(spacing, Math.sqrt(area / max));
  const spots: XZ[] = [];
  let seed = 7; // fixed pseudo-random jitter, so plants don't jump around between renders
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * step * 0.4;
  for (let x = minX + step / 2; x < maxX; x += step) {
    for (let z = minZ + step / 2; z < maxZ; z += step) {
      const p: XZ = [x + rand(), z + rand()];
      if (insidePolygon(p, ring)) spots.push(p);
    }
  }
  return spots.slice(0, max);
}

export type PlantLook = { kind: "stalk" | "bush" | "tree"; color: string; accent?: string };

// How each of the 22 crops looks from far away. Not botanically exact, just recognisable.
const CEREALS = ["rice", "maize", "jute"];
const TREES = ["apple", "banana", "coconut", "coffee", "mango", "orange", "papaya", "pomegranate"];
const ACCENTS: Record<string, string> = {
  apple: "#d64545", orange: "#f39c26", mango: "#f2b705", pomegranate: "#b8283a", papaya: "#f28c28",
  banana: "#e8d44d", coconut: "#7a5230", coffee: "#7b2d26", cotton: "#ffffff", grapes: "#6b3fa0",
  muskmelon: "#e3c25a", watermelon: "#3f8f3a", maize: "#e9c46a",
};

export function plantLook(crop: string | null): PlantLook | null {
  if (!crop) return null;
  if (CEREALS.includes(crop)) return { kind: "stalk", color: crop === "rice" ? "#7cb342" : "#689f38", accent: ACCENTS[crop] };
  if (TREES.includes(crop)) return { kind: "tree", color: "#2e7d32", accent: ACCENTS[crop] };
  return { kind: "bush", color: "#558b2f", accent: ACCENTS[crop] };
}
