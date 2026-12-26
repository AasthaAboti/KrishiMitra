"use client";

// The crop plants in a field: hundreds drawn in one go (instancing = one shape, many positions),
// each with a slightly different size, turn and shade of green so the field looks natural.

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type CropStyle, type Plant, seeded } from "./layout";

// ---------- low-poly plant shapes (built once, shared by every field) ----------

const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map(flat));
  g.computeVertexNormals();
  return g;
};

// A tuft of grass-like blades leaning outwards (rice).
function grainShape() {
  const rand = seeded(11);
  const blades = Array.from({ length: 10 }, (_, i) => {
    const h = 0.45 + rand() * 0.25;
    const b = new THREE.ConeGeometry(0.04, h, 3);
    b.translate(0, h / 2, 0);
    b.rotateZ(0.15 + rand() * 0.45); // lean outwards, like a paddy clump
    b.rotateY((i / 10) * Math.PI * 2 + rand() * 0.3);
    return b;
  });
  return merge(blades);
}

// A tall stalk with long drooping leaves (maize, jute).
function maizeShape() {
  const stalk = new THREE.CylinderGeometry(0.025, 0.04, 1.15, 5);
  stalk.translate(0, 0.575, 0);
  const leaves = Array.from({ length: 5 }, (_, i) => {
    const leaf = new THREE.ConeGeometry(0.06, 0.55, 3);
    leaf.scale(1, 1, 0.25);
    leaf.translate(0, 0.27, 0);
    leaf.rotateZ(0.9);
    leaf.rotateY(i * 2.4);
    leaf.translate(0, 0.3 + i * 0.15, 0);
    return leaf;
  });
  return merge([stalk, ...leaves]);
}

// A low leafy clump (pulses, cotton, coffee…).
function bushShape() {
  const parts = [
    [0, 0.17, 0, 0.19],
    [0.11, 0.13, 0.05, 0.14],
    [-0.09, 0.13, -0.06, 0.14],
  ].map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1, 0.8, 1);
    g.translate(x, y, z);
    return g;
  });
  return merge(parts);
}

// A flat spreading vine (melons).
function vineShape() {
  const parts = [0, 1, 2, 3].map((i) => {
    const g = new THREE.IcosahedronGeometry(0.17, 0);
    g.scale(1.2, 0.35, 1);
    g.translate(Math.cos(i * 1.6) * 0.16, 0.06, Math.sin(i * 1.6) * 0.16);
    return g;
  });
  return merge(parts);
}

// A round tree crown (mango, apple, orange…). The trunk is a separate brown shape.
function crownShape() {
  const parts = [
    [0, 1.05, 0, 0.5],
    [0.28, 0.9, 0.1, 0.36],
    [-0.25, 0.92, -0.12, 0.38],
    [0.05, 1.3, -0.05, 0.32],
  ].map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(x, y, z);
    return g;
  });
  return merge(parts);
}
function trunkShape(height: number) {
  const g = new THREE.CylinderGeometry(0.05, 0.08, height, 6);
  g.translate(0, height / 2, 0);
  return g;
}

// Long fronds radiating from the top of a slim trunk (coconut, banana, papaya).
function frondsShape() {
  const fronds = Array.from({ length: 8 }, (_, i) => {
    const f = new THREE.ConeGeometry(0.12, 0.95, 3);
    f.scale(1, 1, 0.2);
    f.translate(0, 0.47, 0);
    f.rotateZ(1.25 + (i % 2) * 0.25);
    f.rotateY((i / 8) * Math.PI * 2);
    f.translate(0, 1.7, 0);
    return f;
  });
  return merge(fronds);
}

const SHAPES = {
  grain: { body: grainShape, height: 0.65, rowGap: 0.4, gap: 0.2 },
  maize: { body: maizeShape, height: 1.2, rowGap: 0.62, gap: 0.36 },
  bush: { body: bushShape, height: 0.35, rowGap: 0.5, gap: 0.36 },
  vine: { body: vineShape, height: 0.2, rowGap: 0.85, gap: 0.6 },
  tree: { body: crownShape, height: 1.6, rowGap: 1.9, gap: 1.9 },
  palm: { body: frondsShape, height: 2.0, rowGap: 2.0, gap: 2.0 },
} as const;

export const spacingFor = (style: CropStyle) => SHAPES[style.kind];

// ---------- instancing helper ----------

type Item = { x: number; y: number; z: number; turn?: number; scale?: number; color?: THREE.Color };

/** Many copies of one geometry: positions/turns/sizes/colours are written straight to the GPU. */
export function Instanced({ geometry, items, color, roughness = 0.9, castShadow = true, cloud = false }: {
  geometry: THREE.BufferGeometry; items: Item[]; color: string; roughness?: number; castShadow?: boolean;
  cloud?: boolean; // soft, not faded by the haze, no frost on it
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      q.setFromAxisAngle(up, it.turn ?? 0);
      s.setScalar(it.scale ?? 1);
      mesh.setMatrixAt(i, m.compose(p.set(it.x, it.y, it.z), q, s));
      if (it.color) mesh.setColorAt(i, it.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh key={items.length} ref={ref} args={[geometry, undefined, items.length]}
      castShadow={castShadow} receiveShadow={!cloud}>
      {/* White base: each copy's own colour (setColorAt) shows through. */}
      <meshStandardMaterial color={items[0].color ? "#ffffff" : color} roughness={roughness} flatShading={!cloud} fog={!cloud}
        emissive={cloud ? color : "#000000"} emissiveIntensity={cloud ? 0.7 : 1} userData={cloud ? { noFrost: true } : {}} />
    </instancedMesh>
  );
}

// ---------- the crop in one field ----------

/** Each plant's green: the crop's leaf colour, a little lighter or darker per plant. */
function shadeOf(base: string, shade: number) {
  return new THREE.Color(base).offsetHSL((shade - 0.5) * 0.03, 0, (shade - 0.5) * 0.12);
}

export function CropPlants({ style, plants, groundY }: { style: CropStyle; plants: Plant[]; groundY: number }) {
  const shape = SHAPES[style.kind];
  const geometries = useMemo(() => ({
    body: shape.body(),
    trunk: style.kind === "tree" ? trunkShape(0.8) : style.kind === "palm" ? trunkShape(1.75) : null,
    fruit: new THREE.IcosahedronGeometry(style.kind === "vine" ? 0.11 : 0.06, 1),
    cob: (() => {
      const g = new THREE.CapsuleGeometry(0.045, 0.14, 2, 6);
      g.rotateZ(0.35);
      return g;
    })(),
  }), [shape, style.kind]);

  const { bodies, trunks, fruits } = useMemo(() => {
    const rand = seeded(plants.length + 7);
    const bodies: Item[] = plants.map((p) => ({
      x: p.x, y: groundY, z: p.z, turn: p.turn, scale: p.size, color: shadeOf(style.leaf, p.shade),
    }));
    const trunks: Item[] = geometries.trunk ? plants.map((p) => ({ x: p.x, y: groundY, z: p.z, scale: p.size })) : [];
    const fruits: Item[] = [];
    if (style.fruit) {
      for (const p of plants) {
        const s = p.size;
        if (style.kind === "tree") {
          // A few fruits dotted over the crown.
          for (let k = 0; k < 6; k++) {
            const a = rand() * Math.PI * 2;
            const h = 0.8 + rand() * 0.5;
            fruits.push({ x: p.x + Math.cos(a) * 0.48 * s, y: groundY + h * s, z: p.z + Math.sin(a) * 0.48 * s, scale: s });
          }
        } else if (style.kind === "palm") {
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + p.turn;
            fruits.push({ x: p.x + Math.cos(a) * 0.1 * s, y: groundY + 1.62 * s, z: p.z + Math.sin(a) * 0.1 * s, scale: s * 1.4 });
          }
        } else if (style.kind === "maize") {
          fruits.push({ x: p.x + 0.05, y: groundY + 0.62 * s, z: p.z, turn: p.turn, scale: s });
        } else if (style.kind === "vine") {
          if (rand() < 0.6) fruits.push({ x: p.x + (rand() - 0.5) * 0.3, y: groundY + 0.08, z: p.z + (rand() - 0.5) * 0.3, scale: 1 + rand() * 0.4 });
        } else if (rand() < 0.8) {
          // Bushes: cotton bolls, coffee cherries, grapes…
          for (let k = 0; k < 3; k++) {
            const a = rand() * Math.PI * 2;
            fruits.push({ x: p.x + Math.cos(a) * 0.14 * s, y: groundY + (0.18 + rand() * 0.1) * s, z: p.z + Math.sin(a) * 0.14 * s, scale: s * 0.9 });
          }
        }
      }
    }
    return { bodies, trunks, fruits };
  }, [plants, groundY, style, geometries.trunk]);

  return (
    <>
      <Instanced geometry={geometries.body} items={bodies} color={style.leaf} />
      {geometries.trunk && <Instanced geometry={geometries.trunk} items={trunks} color={style.kind === "palm" ? "#8a6a48" : "#5e4230"} />}
      {style.fruit && (
        <Instanced geometry={style.kind === "maize" ? geometries.cob : geometries.fruit} items={fruits}
          color={style.fruit} roughness={0.6} castShadow={false} />
      )}
    </>
  );
}
