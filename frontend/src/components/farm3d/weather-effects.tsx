"use client";

// The weather in the 3D farm: sun, clouds, rain, snow, lightning, frost. All drawn in code.
// Rain and snow move on the graphics card (in the shader), so they cost the phone very little.

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Instanced } from "./crops";
import { seeded, type XZ } from "./layout";

// ---------- sun ----------

export function SunDisc({ center }: { center: XZ }) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,252,235,1)");
    glow.addColorStop(0.24, "rgba(255,240,180,1)");
    glow.addColorStop(0.3, "rgba(255,226,130,0.45)");
    glow.addColorStop(1, "rgba(255,220,120,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <sprite position={[center[0] - 62, 17, center[1] - 78]} scale={[22, 22, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} fog={false} toneMapped={false} />
    </sprite>
  );
}

// ---------- clouds: groups of soft lumps in a ring around the farm ----------

const CLOUDS = 34;

export function Clouds({ amount, color, center }: { amount: number; color: string; center: XZ }) {
  const { geometry, all } = useMemo(() => {
    const rand = seeded(31);
    const all = Array.from({ length: CLOUDS }, (_, i) => {
      const angle = ((i * 0.618) % 1) * Math.PI * 2; // spreads any number of clouds evenly around
      const dist = 78 + rand() * 40;
      const [x, y, z, size] = [Math.cos(angle) * dist, 15 + rand() * 17, Math.sin(angle) * dist, 2.6 + rand() * 2];
      // Lumps in a row across the view, biggest in the middle.
      return Array.from({ length: 6 }, (_, k) => {
        const along = (k - 2.5) * size * 0.75;
        return {
          x: x - Math.sin(angle) * along + (rand() - 0.5) * 2,
          y: y + (rand() - 0.2) * size * 0.35,
          z: z + Math.cos(angle) * along + (rand() - 0.5) * 2,
          scale: size * (1.05 - Math.abs(k - 2.5) * 0.22), turn: rand() * 6,
        };
      });
    });
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    geometry.scale(1, 0.62, 1);
    return { geometry, all };
  }, []);
  const items = useMemo(() => all.slice(0, Math.round(CLOUDS * amount)).flat(), [all, amount]);
  if (!items.length) return null;
  return (
    <group position={[center[0], 0, center[1]]}>
      <Instanced geometry={geometry} items={items} color={color} roughness={1} castShadow={false} cloud />
    </group>
  );
}

// ---------- rain and snow ----------

const AREA = 64; // width of the box that rain falls in, around the farm
const HEIGHT = 24;
const MAX = { rain: 3200, snow: 2600 };

const RAIN_VERTEX = /* glsl */ `
  attribute float tip; // 0 = bottom of the drop, 1 = top
  uniform float time, slant;
  void main() {
    vec3 p = position;
    p.y = mod(position.y - time * 26.0, ${HEIGHT.toFixed(1)}) + tip * 0.75;
    p.x += slant * p.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const RAIN_FRAGMENT = /* glsl */ `
  void main() { gl_FragColor = vec4(0.86, 0.92, 0.98, 0.42); }`;

const SNOW_VERTEX = /* glsl */ `
  uniform float time, slant, pixels;
  void main() {
    vec3 p = position;
    p.y = mod(position.y - time * 2.2, ${HEIGHT.toFixed(1)});
    p.x += slant * p.y + sin(time * 0.8 + position.z) * 0.5;
    p.z += cos(time * 0.6 + position.x) * 0.5;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = pixels * 0.16 / max(1.0, -view.z);
    gl_Position = projectionMatrix * view;
  }`;
const SNOW_FRAGMENT = /* glsl */ `
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(1.0, 1.0, 1.0, 0.9 * smoothstep(0.5, 0.25, d));
  }`;

export function Precipitation({ kind, amount, slant, center }: { kind: "rain" | "snow"; amount: number; slant: number; center: XZ }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const count = Math.round(MAX[kind] * amount);
  const geometry = useMemo(() => {
    const rand = seeded(77);
    const perDrop = kind === "rain" ? 2 : 1; // a raindrop is a short line, a snowflake one point
    const pos = new Float32Array(count * perDrop * 3);
    const tip = new Float32Array(count * perDrop);
    for (let i = 0; i < count; i++) {
      const at = [(rand() - 0.5) * AREA, rand() * HEIGHT, (rand() - 0.5) * AREA];
      for (let k = 0; k < perDrop; k++) {
        pos.set(at, (i * perDrop + k) * 3);
        tip[i * perDrop + k] = k;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("tip", new THREE.BufferAttribute(tip, 1));
    return g;
  }, [kind, count]);
  const uniforms = useMemo(() => ({ time: { value: 0 }, slant: { value: 0 }, pixels: { value: 800 } }), []);

  useFrame(({ clock, size, viewport }) => {
    const u = material.current?.uniforms;
    if (!u) return;
    u.time.value = clock.elapsedTime;
    u.slant.value = slant;
    u.pixels.value = size.height * viewport.dpr * 1.3;
  });

  const rain = kind === "rain";
  const shader = (
    <shaderMaterial ref={material} uniforms={uniforms} transparent depthWrite={false}
      vertexShader={rain ? RAIN_VERTEX : SNOW_VERTEX} fragmentShader={rain ? RAIN_FRAGMENT : SNOW_FRAGMENT} />
  );
  const place: [number, number, number] = [center[0], 0, center[1]];
  // frustumCulled off: the shader moves the drops, so three.js can't tell where they are.
  return rain
    ? <lineSegments geometry={geometry} position={place} frustumCulled={false}>{shader}</lineSegments>
    : <points geometry={geometry} position={place} frustumCulled={false}>{shader}</points>;
}

// ---------- lightning: one soft flash every 7 seconds (never fast flicker, which can harm some people) ----------

export function Lightning() {
  const light = useRef<THREE.AmbientLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 7;
    if (light.current) light.current.intensity = t < 0.6 ? 2.2 * Math.sin((t / 0.6) * Math.PI) : 0;
  });
  return <ambientLight ref={light} color="#dfe8ff" intensity={0} />;
}

// ---------- frost and snow lying on everything ----------

const whiteness = { value: 0 }; // shared by every material in the scene

/** Teaches a material to turn white, mostly on the sides that face up, like real frost and snow. */
function addFrost(material: THREE.MeshStandardMaterial) {
  material.userData.frost = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.whiteness = whiteness;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float whiteness;\nvoid main() {")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float facingUp = inverseTransformDirection(normal, viewMatrix).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), whiteness * (0.2 + 0.8 * smoothstep(-0.1, 0.75, facingUp)));`);
  };
  material.customProgramCacheKey = () => "frost";
  material.needsUpdate = true;
}

/** Put this last in the scene. Runs after every render, so newly added crops get frost too. */
export function Frost({ amount }: { amount: number }) {
  const { scene, invalidate } = useThree();
  useLayoutEffect(() => {
    whiteness.value = amount;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m instanceof THREE.MeshStandardMaterial && !m.userData.frost && !m.userData.noFrost) addFrost(m);
    });
    invalidate();
  });
  return null;
}
