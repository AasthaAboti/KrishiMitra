// Lays the farmer's fields out on flat ground (x east, z south) in scene units.
// Pure functions, no three.js, so they are easy to reason about and test.

export type XZ = [number, number];

export type PlotShape = { id: number; ring: XZ[]; center: XZ; size: number };

export const SCENE_SIZE = 20; // the whole farm fits in about 20×20 units
const GAP_M = 6; // a path between neighbouring fields, in metres

/**
 * Each field is a rectangle of its real length × breadth, placed side by side in rows
 * (like plots along a village track), then the whole farm is scaled to fit the scene.
 */
export function layoutFields(fields: { id: number; length_m: number; breadth_m: number }[]): PlotShape[] {
  if (!fields.length) return [];
  const totalArea = fields.reduce((sum, f) => sum + f.length_m * f.breadth_m, 0);
  const rowLimit = Math.max(...fields.map((f) => f.length_m), Math.sqrt(totalArea) * 1.6);

  // Shelf packing: fill a row left to right, start a new row when it gets too wide.
  const placed: { id: number; x: number; z: number; w: number; d: number }[] = [];
  let [x, z, rowDepth] = [0, 0, 0];
  for (const f of fields) {
    if (x > 0 && x + f.length_m > rowLimit) [x, z, rowDepth] = [0, z + rowDepth + GAP_M, 0];
    placed.push({ id: f.id, x, z, w: f.length_m, d: f.breadth_m });
    x += f.length_m + GAP_M;
    rowDepth = Math.max(rowDepth, f.breadth_m);
  }

  const width = Math.max(...placed.map((p) => p.x + p.w));
  const depth = Math.max(...placed.map((p) => p.z + p.d));
  const scale = SCENE_SIZE / Math.max(width, depth, 1);
  return placed.map((p) => {
    // Centre the whole farm on (0, 0).
    const [x0, z0] = [(p.x - width / 2) * scale, (p.z - depth / 2) * scale];
    const [x1, z1] = [x0 + p.w * scale, z0 + p.d * scale];
    return {
      id: p.id,
      ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as XZ[],
      center: [(x0 + x1) / 2, (z0 + z1) / 2] as XZ,
      size: Math.max(x1 - x0, z1 - z0),
    };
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

/** Seeded random numbers (0..1): the same farm always looks the same between visits. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Direction (radians) of the field's longest side: crops are planted in rows along it. */
export function rowAngle(ring: XZ[]): number {
  let best = 0;
  let angle = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) [best, angle] = [len, Math.atan2(b[1] - a[1], b[0] - a[0])];
  });
  return angle;
}

function distToSegment([px, pz]: XZ, [ax, az]: XZ, [bx, bz]: XZ) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Inside the field and at least `margin` away from its edge. */
export function insideWithMargin(p: XZ, ring: XZ[], margin: number): boolean {
  if (!insidePolygon(p, ring)) return false;
  return ring.every((a, i) => distToSegment(p, a, ring[(i + 1) % ring.length]) >= margin);
}

export type Plant = { x: number; z: number; turn: number; size: number; shade: number };

/**
 * Plants in straight rows along the field's longest side, like a real sown field.
 * rowGap = distance between rows, gap = distance between plants in a row. Never more than `max`.
 */
export function rowPlants(ring: XZ[], rowGap: number, gap: number, margin: number, max: number, seed: number): Plant[] {
  const angle = rowAngle(ring);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // Work in a turned frame: u runs along the rows, v across them.
  const uv = ring.map(([x, z]) => [x * cos + z * sin, -x * sin + z * cos]);
  const us = uv.map((p) => p[0]);
  const vs = uv.map((p) => p[1]);
  const area = (Math.max(...us) - Math.min(...us)) * (Math.max(...vs) - Math.min(...vs));
  const grow = Math.max(1, Math.sqrt((area / (rowGap * gap)) / max)); // spread out if too many
  const [rg, pg] = [rowGap * grow, gap * grow];
  const rand = seeded(seed);
  const plants: Plant[] = [];
  for (let v = Math.min(...vs) + rg / 2; v < Math.max(...vs); v += rg) {
    for (let u = Math.min(...us) + pg / 2; u < Math.max(...us); u += pg) {
      const uu = u + (rand() - 0.5) * pg * 0.35;
      const vv = v + (rand() - 0.5) * rg * 0.12;
      const p: XZ = [uu * cos - vv * sin, uu * sin + vv * cos];
      if (insideWithMargin(p, ring, margin)) {
        plants.push({ x: p[0], z: p[1], turn: rand() * Math.PI * 2, size: 0.8 + rand() * 0.4, shade: rand() });
      }
    }
  }
  return plants.slice(0, max);
}

/** The field outline pushed outwards by `dist` (where the fence goes). */
export function offsetRing(ring: XZ[], dist: number): XZ[] {
  const signedArea = ring.reduce((s, [x1, z1], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length];
    return s + x1 * z2 - x2 * z1;
  }, 0);
  const out = signedArea > 0 ? -1 : 1;
  const normal = (a: XZ, b: XZ): XZ => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dz) || 1;
    return [(dz / len) * out, (-dx / len) * out];
  };
  return ring.map((p, i) => {
    const prev = ring[(i - 1 + ring.length) % ring.length];
    const next = ring[(i + 1) % ring.length];
    const [n1, n2] = [normal(prev, p), normal(p, next)];
    const [mx, mz] = [n1[0] + n2[0], n1[1] + n2[1]];
    const m = Math.hypot(mx, mz) || 1;
    const scale = dist / Math.max(0.3, (mx * n1[0] + mz * n1[1]) / m); // keep corners at the right distance
    return [p[0] + (mx / m) * scale, p[1] + (mz / m) * scale];
  });
}

/** Fence posts along a closed outline, about `spacing` apart, including every corner. */
export function fencePosts(ring: XZ[], spacing: number): XZ[] {
  const posts: XZ[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing));
    for (let k = 0; k < n; k++) posts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  return posts;
}

export type CropStyle = {
  kind: "grain" | "maize" | "bush" | "vine" | "tree" | "palm";
  leaf: string;
  fruit?: string;
};

// How each of the 22 crops looks from a little way off. Recognisable, not botanically exact.
const STYLES: Record<string, CropStyle> = {
  rice: { kind: "grain", leaf: "#7cae3c" },
  maize: { kind: "maize", leaf: "#5f9a2e", fruit: "#e9c46a" },
  jute: { kind: "maize", leaf: "#4f8f2a" },
  cotton: { kind: "bush", leaf: "#4f7f2c", fruit: "#f7f7f2" },
  chickpea: { kind: "bush", leaf: "#6f9a3a" },
  kidneybeans: { kind: "bush", leaf: "#4f8a2b" },
  pigeonpeas: { kind: "bush", leaf: "#5a8c30" },
  mothbeans: { kind: "bush", leaf: "#7a9e3e" },
  mungbean: { kind: "bush", leaf: "#5c9636" },
  blackgram: { kind: "bush", leaf: "#4c7f2a" },
  lentil: { kind: "bush", leaf: "#7fa64a" },
  watermelon: { kind: "vine", leaf: "#4e8a2c", fruit: "#2f6b2a" },
  muskmelon: { kind: "vine", leaf: "#5b9534", fruit: "#dcc07a" },
  grapes: { kind: "bush", leaf: "#3f7a2a", fruit: "#5b2a86" },
  coffee: { kind: "bush", leaf: "#2f6a2a", fruit: "#9c2b23" },
  apple: { kind: "tree", leaf: "#3d7d32", fruit: "#c9302c" },
  mango: { kind: "tree", leaf: "#2e6b2c", fruit: "#f2b134" },
  orange: { kind: "tree", leaf: "#3a7a30", fruit: "#f08a1c" },
  pomegranate: { kind: "tree", leaf: "#447f34", fruit: "#b3203a" },
  coconut: { kind: "palm", leaf: "#4f8f36", fruit: "#7a5230" },
  banana: { kind: "palm", leaf: "#6aa33a", fruit: "#e8d44d" },
  papaya: { kind: "palm", leaf: "#4f9a3a", fruit: "#f28c28" },
};

export function cropStyle(crop: string | null): CropStyle | null {
  return crop ? (STYLES[crop] ?? { kind: "bush", leaf: "#5a8c30" }) : null;
}
