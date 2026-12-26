"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { WeatherIcon } from "@/components/weather/weather-icon";
import type { Weather } from "@/lib/api";
import { cropIcon, cropName } from "@/lib/crops";
import { CropPlants, spacingFor } from "./crops";
import { cropStyle, layoutFields, rowAngle, rowPlants, SCENE_SIZE, type XZ } from "./layout";
import { Barn, FarmHouse, Fence, furrowTexture, grassTexture, HayBales, Pond, Tractor, Track, Trees, WaterTank } from "./props";
import { Clouds, Frost, Lightning, Precipitation, SunDisc } from "./weather-effects";
import { DEFAULT_LOOK, weatherViews } from "./weather-look";

export type Farm3DField = {
  id: number;
  name: string;
  crop: string | null;
  area_hectares: number;
  length_m: number;
  breadth_m: number;
  price: { commodity: string; median_modal: number } | null;
};

const SOIL_TOP = 0.14; // the field's soil sits a little above the grass
const SUN: [number, number, number] = [-30, 38, 6];

// The field's soil, cut to its real shape, with furrows running along the crop rows.
function Soil({ ring, rowGap, hovered }: { ring: XZ[]; rowGap: number; hovered: boolean }) {
  const { geometry, texture } = useMemo(() => {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: SOIL_TOP, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.04, bevelSegments: 1 });
    g.rotateX(-Math.PI / 2);
    // Texture coordinates: u along the rows, v across them (one furrow per row gap).
    const angle = rowAngle(ring);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      uv[i * 2] = (x * cos + z * sin) / 4;
      uv[i * 2 + 1] = (-x * sin + z * cos) / rowGap;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return { geometry: g, texture: furrowTexture() };
  }, [ring, rowGap]);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={texture} roughness={1} emissive="#6b4a1f" emissiveIntensity={hovered ? 0.35 : 0} />
    </mesh>
  );
}

function FieldModel({ field, ring, hovered, onHover }: {
  field: Farm3DField; ring: XZ[]; hovered: boolean; onHover: (id: number | null) => void;
}) {
  const router = useRouter();
  const style = cropStyle(field.crop);
  const spacing = style ? spacingFor(style) : { rowGap: 0.5, gap: 0.5 };
  const plants = useMemo(
    () => (style ? rowPlants(ring, spacing.rowGap, spacing.gap, 0.35, 6000, field.id * 101) : []),
    [ring, style, spacing.rowGap, spacing.gap, field.id],
  );

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(field.id);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    onHover(null);
    document.body.style.cursor = "";
  };

  return (
    <group onPointerOver={over} onPointerOut={out} onClick={() => router.push(`/fields/${field.id}/recommend`)}>
      <Soil ring={ring} rowGap={spacing.rowGap} hovered={hovered} />
      {style && <CropPlants style={style} plants={plants} groundY={SOIL_TOP + 0.04} />}
      <Fence ring={ring} />
    </group>
  );
}

/**
 * Keeps the HTML labels (outside the canvas) over their fields. Runs on every redraw and moves
 * the label boxes directly, so turning the camera doesn't re-render React.
 * (drei's <Html> was avoided: it starts a second React root that breaks when Next.js hides the page.)
 */
function LabelTracker({ anchors, labels }: { anchors: { id: number; pos: THREE.Vector3 }[]; labels: React.RefObject<Map<number, HTMLDivElement>> }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (const a of anchors) {
      const el = labels.current?.get(a.id);
      if (!el) continue;
      v.copy(a.pos).project(camera);
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
      el.style.visibility = v.z > 1 ? "hidden" : "visible";
    }
  });
  return null;
}

const REDUCE_MOTION = "(prefers-reduced-motion: reduce)";

/** True if the person asked their device for less movement on screen. */
function useReducedMotion() {
  return useSyncExternalStore(
    (changed) => {
      const q = window.matchMedia(REDUCE_MOTION);
      q.addEventListener("change", changed);
      return () => q.removeEventListener("change", changed);
    },
    () => window.matchMedia(REDUCE_MOTION).matches,
    () => true,
  );
}

export default function FarmScene({ fields, weather }: { fields: Farm3DField[]; weather: Weather | null }) {
  const views = useMemo(() => weatherViews(weather), [weather]);
  const [day, setDay] = useState("now");
  const view = views.find((v) => v.key === day) ?? views[0];
  const look = view?.look ?? DEFAULT_LOOK;

  // Rain and snow need constant redrawing; do it only while the farm is on screen.
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const watcher = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);
  const reducedMotion = useReducedMotion();
  const moving = (look.rain > 0 || look.snow > 0) && onScreen && !reducedMotion;

  const plots = useMemo(() => layoutFields(fields), [fields]);
  const byId = useMemo(() => new Map(fields.map((f) => [f.id, f])), [fields]);
  const [hovered, setHovered] = useState<number | null>(null);
  const labels = useRef(new Map<number, HTMLDivElement>());

  // Where everything goes: the farmyard on the west side of the fields, a pond to the east,
  // trees all around. Positions follow the fields, so any farm layout works.
  const site = useMemo(() => {
    const pts = plots.flatMap((p) => p.ring);
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[1]);
    const [L, R, T, B] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const midZ = (T + B) / 2;
    const yard = L - 5.5;
    const house: XZ = [yard, midZ - 3.2];
    const barn: XZ = [yard - 0.3, midZ + 3.4];
    const tank: XZ = [yard - 3.2, midZ - 0.6];
    const pond: XZ = [R + 5, B - 3];
    const center: XZ = [(yard - 4 + R + 8) / 2, midZ];
    const radius = Math.max(R - yard + 12, B - T + 8) / 2;
    return {
      L, R, T, B, midZ, yard, house, barn, tank, pond, center, radius,
      bales: [[yard + 2.2, 0.38, midZ + 5.6], [yard + 2.9, 0.38, midZ + 6.3], [yard + 1.6, 0.38, midZ + 6.6]] as [number, number, number][],
      avoid: [
        { at: house, r: 3.2 }, { at: barn, r: 3.6 }, { at: tank, r: 1.6 }, { at: pond, r: 4.5 },
        { at: [yard + 2.2, midZ + 6] as XZ, r: 2 }, { at: [yard + 2.6, midZ] as XZ, r: 2 },
        // Keep the view clear: no trees between the camera (south) and the fields.
        { at: [(L + R) / 2 + 3, B + 6] as XZ, r: 8 }, { at: [(L + R) / 2 + 10, B + 14] as XZ, r: 9 },
      ],
    };
  }, [plots]);

  const anchors = useMemo(() => plots.map((p) => {
    const style = cropStyle(byId.get(p.id)?.crop ?? null);
    const top = style ? ({ grain: 0.6, maize: 1.4, bush: 0.5, vine: 0.4, tree: 2, palm: 2.4 } as const)[style.kind] : 0.3;
    return { id: p.id, pos: new THREE.Vector3(p.center[0], SOIL_TOP + top + 0.4, p.center[1]) };
  }), [plots, byId]);

  const grass = useMemo(() => {
    const t = grassTexture();
    t.repeat.set(60, 60);
    return t;
  }, []);

  const d = SCENE_SIZE;
  const [cx, cz] = site.center;
  const shadow = site.radius + 10;

  return (
    // [&_canvas]:touch-pan-y!: the camera controls set touch-action on the canvas; this CSS (!important)
    // wins, so one finger scrolls the page and two-finger gestures still reach the controls.
    <div ref={box} className="relative isolate h-[420px] w-full overflow-hidden rounded-xl bg-[#cfe0e8] [&_canvas]:touch-pan-y!">
      <div className="absolute inset-0" role="img" aria-label={`3D view of your farm: ${fields.map((f) => `${f.name}${f.crop ? `, ${cropName(f.crop)}` : ""}`).join("; ")}${view ? `. Weather ${view.summary}` : ""}`}>
      {/* "demand" = only redraw when something changes, to save battery. */}
      <Canvas frameloop={moving ? "always" : "demand"} shadows dpr={[1, 2]}
        camera={{ position: [cx + d * 0.55, d * 0.4, cz + d * 1.15], fov: 42, near: 0.1, far: 2000 }}>
        <color attach="background" args={[look.sky]} />
        {look.sunny && <SunDisc center={site.center} />}
        <Clouds amount={look.clouds} color={look.cloudColor} center={site.center} />
        {/* Haze: the ground fades into the sky at the horizon. */}
        <fog attach="fog" args={[look.haze, d * 2.2 * look.hazeStart, d * 5 * look.hazeStart]} />
        <hemisphereLight args={["#e8f1ff", "#4f6b2a", 0.95 + 0.45 * look.sun]} />
        <directionalLight position={[cx + SUN[0], SUN[1], cz + SUN[2]]} intensity={2.1 * look.sun} color="#fff3dd" castShadow
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-shadow} shadow-camera-right={shadow} shadow-camera-top={shadow} shadow-camera-bottom={-shadow}
          shadow-camera-near={1} shadow-camera-far={150} target-position={[cx, 0, cz]} />

        {/* Grass everywhere */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
          <circleGeometry args={[d * 6, 64]} />
          <meshStandardMaterial map={grass} roughness={1} />
        </mesh>

        {plots.map((p) => {
          const f = byId.get(p.id);
          return f ? <FieldModel key={p.id} field={f} ring={p.ring} hovered={hovered === p.id} onHover={setHovered} /> : null;
        })}

        {/* The farmyard */}
        <FarmHouse position={[site.house[0], 0, site.house[1]]} turn={Math.PI / 2} />
        <Barn position={[site.barn[0], 0, site.barn[1]]} turn={Math.PI / 2} />
        <Tractor position={[site.yard + 2.6, 0, site.midZ + 0.4]} turn={Math.PI / 2 + 0.3} />
        <WaterTank position={[site.tank[0], 0, site.tank[1]]} />
        <HayBales spots={site.bales} />
        <Track from={[site.yard + 1.6, site.midZ - 3.2]} to={[site.L - 0.2, site.midZ - 3.2]} />
        <Track from={[site.yard + 1.6, site.midZ + 3.4]} to={[site.yard + 1.6, site.midZ - 3.2]} />
        <Pond position={[site.pond[0], 0, site.pond[1]]} size={[2.8, 1.8]} />
        <Trees center={site.center} inner={site.radius * 0.55} outer={site.radius + 16} avoid={site.avoid}
          fields={plots.map((p) => p.ring)} count={70} />

        {look.rain > 0 && <Precipitation kind="rain" amount={look.rain} slant={look.slant} center={site.center} />}
        {look.snow > 0 && <Precipitation kind="snow" amount={look.snow} slant={look.slant} center={site.center} />}
        {look.storm && moving && <Lightning />}
        <Frost amount={look.white} />

        <LabelTracker anchors={anchors} labels={labels} />
        {/* Drag to turn, scroll/pinch to zoom; can't go below the ground or too far away.
            On phones one finger scrolls the page; two fingers turn and zoom the farm. */}
        <OrbitControls makeDefault enablePan={false} minDistance={d * 0.35} maxDistance={d * 2.4}
          maxPolarAngle={Math.PI / 2.25} target={[cx, 1.6, cz]}
          touches={{ ONE: undefined as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }} />
      </Canvas>
      </div>

      {/* Labels: ordinary HTML on top of the canvas, moved by LabelTracker. */}
      {fields.map((f) => (
        <div key={f.id} ref={(el) => { if (el) labels.current.set(f.id, el); else labels.current.delete(f.id); }}
          className="pointer-events-none absolute top-0 left-0" style={{ visibility: "hidden" }}>
          <div className={`whitespace-nowrap rounded-lg border border-white/10 bg-[#131a16]/85 px-2.5 py-1.5 text-xs text-[#e6eee8] shadow-lg backdrop-blur transition-transform ${hovered === f.id ? "scale-110" : ""}`}>
            <p className="font-semibold">{f.name}</p>
            <p className="text-[#a9b6ae]">
              {f.crop ? `${cropIcon(f.crop)} ${cropName(f.crop)}` : "Empty · see crop advice"} · {f.area_hectares} ha
            </p>
            {hovered === f.id && f.price && (
              <p className="text-[#7ee2a0]">Mandi ₹{f.price.median_modal.toLocaleString("en-IN")}/q</p>
            )}
          </div>
        </div>
      ))}

      {/* Weather: what is showing, and a button for each day of the forecast. */}
      {view && (
        <>
          <p aria-live="polite" className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#131a16]/85 px-2.5 py-1.5 text-xs text-[#e6eee8] backdrop-blur">
            {view.summary}
          </p>
          <div role="group" aria-label="Show the weather for"
            className="absolute bottom-3 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 gap-1 overflow-x-auto rounded-xl bg-[#131a16]/85 p-1 backdrop-blur">
            {views.map((v) => (
              <button key={v.key} type="button" aria-pressed={v.key === view.key} aria-label={v.summary} onClick={() => setDay(v.key)}
                className="flex min-w-11 shrink-0 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] text-[#a9b6ae] transition-colors hover:text-[#e6eee8] aria-pressed:bg-white/15 aria-pressed:text-[#e6eee8]">
                <WeatherIcon kind={v.kind} className="size-4" />
                {v.tab}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
