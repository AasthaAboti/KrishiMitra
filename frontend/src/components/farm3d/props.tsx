"use client";

// Everything around the fields that makes it look like a farm: fence, farmhouse, barn, tractor,
// haystacks, water tank, pond, trees and grass. Simple low-poly shapes, no image files needed.

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Instanced } from "./crops";
import { fencePosts, insideWithMargin, offsetRing, seeded, type XZ } from "./layout";

type V3 = [number, number, number];

// A box that casts and receives shadows.
function Box({ size, position, color, rotation, roughness = 0.9 }: {
  size: V3; position: V3; color: string; rotation?: V3; roughness?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

// A triangular roof: width across, rise up, length along the ridge.
function Roof({ width, rise, length, position, color }: { width: number; rise: number; length: number; position: V3; color: string }) {
  const geometry = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, rise)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    g.translate(0, 0, -length / 2);
    return g;
  }, [width, rise, length]);
  return (
    <mesh geometry={geometry} position={position} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.8} flatShading />
    </mesh>
  );
}

// ---------- buildings & machines (each built around its own centre, door facing +z) ----------

export function FarmHouse({ position, turn = 0 }: { position: V3; turn?: number }) {
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <Box size={[3.2, 0.15, 2.6]} position={[0, 0.07, 0]} color="#b9a88f" />
      <Box size={[3, 1.5, 2.4]} position={[0, 0.9, 0]} color="#efe3c8" />
      <Roof width={3.5} rise={1.1} length={2.9} position={[0, 1.65, 0]} color="#b0533a" />
      <Box size={[0.25, 0.8, 0.25]} position={[0.9, 2.3, -0.4]} color="#8c6f5a" />
      <Box size={[0.55, 0.95, 0.06]} position={[0, 0.62, 1.22]} color="#6b4428" />
      {[-0.95, 0.95].map((x) => (
        <Box key={x} size={[0.55, 0.45, 0.06]} position={[x, 1.05, 1.22]} color="#3b5568" roughness={0.3} />
      ))}
      {/* Porch roof */}
      <Box size={[1.6, 0.08, 0.7]} position={[0, 1.35, 1.5]} color="#8c4a35" rotation={[0.18, 0, 0]} />
    </group>
  );
}

export function Barn({ position, turn = 0 }: { position: V3; turn?: number }) {
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <Box size={[2.8, 1.9, 3.8]} position={[0, 0.95, 0]} color="#a3342b" />
      <Roof width={3.2} rise={1.2} length={4} position={[0, 1.9, 0]} color="#4b4f52" />
      {/* Big doors with the white cross trim */}
      <Box size={[1.3, 1.3, 0.06]} position={[0, 0.65, 1.92]} color="#8a2b23" />
      <Box size={[1.4, 0.08, 0.08]} position={[0, 1.32, 1.95]} color="#f2ede4" />
      <Box size={[1.75, 0.07, 0.07]} position={[0, 0.65, 1.96]} rotation={[0, 0, 0.75]} color="#f2ede4" />
      <Box size={[1.75, 0.07, 0.07]} position={[0, 0.65, 1.96]} rotation={[0, 0, -0.75]} color="#f2ede4" />
      <Box size={[0.6, 0.5, 0.06]} position={[0, 2.25, 1.93]} color="#f2ede4" />
    </group>
  );
}

function Wheel({ r, w, position }: { r: number; w: number; position: V3 }) {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[r, r, w, 14]} />
        <meshStandardMaterial color="#1f1f1f" roughness={0.95} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[r * 0.55, r * 0.55, w + 0.02, 10]} />
        <meshStandardMaterial color="#e0b12b" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function Tractor({ position, turn = 0 }: { position: V3; turn?: number }) {
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <Box size={[0.5, 0.35, 1.2]} position={[0, 0.5, 0.15]} color="#c0392b" roughness={0.5} />
      <Box size={[0.42, 0.28, 0.5]} position={[0, 0.48, 0.75]} color="#c0392b" roughness={0.5} />
      {/* Cab */}
      <Box size={[0.62, 0.06, 0.62]} position={[0, 1.18, -0.2]} color="#c0392b" roughness={0.5} />
      <Box size={[0.58, 0.5, 0.56]} position={[0, 0.9, -0.2]} color="#9fc3d6" roughness={0.2} />
      <Box size={[0.05, 0.4, 0.05]} position={[0.15, 0.85, 0.6]} color="#333" />
      <Wheel r={0.38} w={0.24} position={[0.42, 0.38, -0.3]} />
      <Wheel r={0.38} w={0.24} position={[-0.42, 0.38, -0.3]} />
      <Wheel r={0.22} w={0.16} position={[0.32, 0.22, 0.75]} />
      <Wheel r={0.22} w={0.16} position={[-0.32, 0.22, 0.75]} />
    </group>
  );
}

export function WaterTank({ position }: { position: V3 }) {
  return (
    <group position={position}>
      {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z]) => (
        <Box key={`${x}${z}`} size={[0.08, 1.4, 0.08]} position={[x, 0.7, z]} color="#6d6d6d" />
      ))}
      <mesh position={[0, 1.85, 0]} castShadow>
        <cylinderGeometry args={[0.6, 0.6, 0.9, 16]} />
        <meshStandardMaterial color="#2f3a40" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.45, 0]} castShadow>
        <coneGeometry args={[0.62, 0.3, 16]} />
        <meshStandardMaterial color="#2f3a40" roughness={0.6} />
      </mesh>
    </group>
  );
}

// Round straw bales lying on their side.
export function HayBales({ spots }: { spots: V3[] }) {
  return spots.map((p, i) => (
    <mesh key={i} position={p} rotation={[0, i * 0.8, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[0.38, 0.38, 0.55, 14]} />
      <meshStandardMaterial color="#d6b25e" roughness={1} />
    </mesh>
  ));
}

export function Pond({ position, size }: { position: V3; size: [number, number] }) {
  return (
    <group position={position} scale={[size[0], 1, size[1]]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[1.12, 32]} />
        <meshStandardMaterial color="#b9a77f" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#3f86a8" roughness={0.15} metalness={0.2} userData={{ noFrost: true }} />
      </mesh>
    </group>
  );
}

// A dirt track between two points.
export function Track({ from, to, width = 0.9 }: { from: XZ; to: XZ; width?: number }) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  return (
    <mesh position={[(from[0] + to[0]) / 2, 0.015, (from[1] + to[1]) / 2]} rotation={[-Math.PI / 2, 0, -angle]} receiveShadow>
      <planeGeometry args={[len, width]} />
      <meshStandardMaterial color="#a88a62" roughness={1} />
    </mesh>
  );
}

// ---------- fence around a field ----------

export function Fence({ ring, groundY = 0 }: { ring: XZ[]; groundY?: number }) {
  const { posts, rails, postGeo, railGeo } = useMemo(() => {
    const line = offsetRing(ring, 0.55);
    const pts = fencePosts(line, 1.1);
    const posts = pts.map(([x, z]) => ({ x, y: groundY + 0.28, z }));
    const rails: { x: number; y: number; z: number; turn: number; scale: number }[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const h of [0.2, 0.42]) rails.push({ x: (a[0] + b[0]) / 2, y: groundY + h, z: (a[1] + b[1]) / 2, turn, scale: len });
    });
    // Rails are 1 unit long and stretched (scale) to each gap; keep their thickness by scaling only x.
    const railGeo = new THREE.BoxGeometry(1, 0.05, 0.035);
    return { posts, rails, postGeo: new THREE.BoxGeometry(0.08, 0.56, 0.08), railGeo };
  }, [ring, groundY]);
  return (
    <>
      <Instanced geometry={postGeo} items={posts} color="#7a5a3c" />
      <StretchedRails geometry={railGeo} rails={rails} />
    </>
  );
}

// Like Instanced, but stretched along x only (rails get longer, not thicker).
function StretchedRails({ geometry, rails }: { geometry: THREE.BufferGeometry; rails: { x: number; y: number; z: number; turn: number; scale: number }[] }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color: "#8a6a48", roughness: 0.9 }), rails.length);
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    rails.forEach((r, i) => {
      q.setFromAxisAngle(up, r.turn);
      m.setMatrixAt(i, mat.compose(new THREE.Vector3(r.x, r.y, r.z), q, new THREE.Vector3(r.scale, 1, 1)));
    });
    m.castShadow = true;
    m.computeBoundingSphere();
    return m;
  }, [geometry, rails]);
  return <primitive object={mesh} />;
}

// ---------- trees around the farm ----------

export function Trees({ center, inner, outer, avoid, fields, count, seed = 3 }: {
  center: XZ; inner: number; outer: number; avoid: { at: XZ; r: number }[]; fields: XZ[][]; count: number; seed?: number;
}) {
  const { trunks, crowns, crownGeo, trunkGeo } = useMemo(() => {
    const rand = seeded(seed);
    const spots: { x: number; z: number; s: number; shade: number }[] = [];
    for (let tries = 0; spots.length < count && tries < count * 30; tries++) {
      const a = rand() * Math.PI * 2;
      const d = inner + Math.sqrt(rand()) * (outer - inner);
      const p: XZ = [center[0] + Math.cos(a) * d, center[1] + Math.sin(a) * d];
      if (avoid.some((o) => Math.hypot(p[0] - o.at[0], p[1] - o.at[1]) < o.r)) continue;
      if (fields.some((ring) => insideWithMargin(p, offsetRing(ring, 1.6), 0))) continue;
      if (spots.some((t) => Math.hypot(t.x - p[0], t.z - p[1]) < 1.4)) continue;
      spots.push({ x: p[0], z: p[1], s: 0.8 + rand() * 0.7, shade: rand() });
    }
    const crownGeo = (() => {
      const parts = [[0, 1.6, 0, 0.75], [0.4, 1.35, 0.2, 0.5], [-0.35, 1.4, -0.2, 0.55], [0, 2.05, 0, 0.5]].map(([x, y, z, r]) => {
        const g = new THREE.IcosahedronGeometry(r, 1).toNonIndexed();
        g.translate(x, y, z);
        return g;
      });
      const g = mergeGeometries(parts);
      g.computeVertexNormals();
      return g;
    })();
    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 1.3, 6);
    trunkGeo.translate(0, 0.65, 0);
    const greens = ["#3f7a32", "#4d8a3a", "#2f6a2e", "#5b8f3c"];
    return {
      crownGeo,
      trunkGeo,
      trunks: spots.map((t) => ({ x: t.x, y: 0, z: t.z, scale: t.s })),
      crowns: spots.map((t) => ({
        x: t.x, y: 0, z: t.z, scale: t.s, turn: t.shade * 6,
        color: new THREE.Color(greens[Math.floor(t.shade * greens.length)]).offsetHSL(0, 0, (t.shade - 0.5) * 0.06),
      })),
    };
  }, [center, inner, outer, avoid, fields, count, seed]);
  return (
    <>
      <Instanced geometry={trunkGeo} items={trunks} color="#5e4230" />
      <Instanced geometry={crownGeo} items={crowns} color="#3f7a32" />
    </>
  );
}

// ---------- textures drawn in code (no image downloads) ----------

/** Grass: green with small light/dark speckles, repeated over the ground. */
export function grassTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#7da34a";
  g.fillRect(0, 0, 128, 128);
  const rand = seeded(5);
  for (let i = 0; i < 1400; i++) {
    const l = 30 + rand() * 25;
    g.fillStyle = `hsl(${85 + rand() * 20}, ${35 + rand() * 20}%, ${l}%)`;
    g.fillRect(rand() * 128, rand() * 128, 1 + rand() * 2, 1 + rand() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Ploughed soil: light ridges and dark furrows across v, with grainy noise. */
export function furrowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  for (let y = 0; y < 64; y++) {
    const ridge = (Math.cos((y / 64) * Math.PI * 2) + 1) / 2; // 1 = top of ridge, 0 = furrow
    g.fillStyle = `hsl(28, ${32 + ridge * 6}%, ${22 + ridge * 16}%)`;
    g.fillRect(0, y, 64, 1);
  }
  const rand = seeded(9);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = rand() < 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,240,220,0.10)";
    g.fillRect(rand() * 64, rand() * 64, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
