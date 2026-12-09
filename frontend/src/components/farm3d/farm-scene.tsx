"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { cropIcon, cropName } from "@/lib/crops";
import { layoutFields, plantLook, plantSpots, SCENE_SIZE, type XZ } from "./layout";

export type Farm3DField = {
  id: number;
  name: string;
  crop: string | null;
  area_hectares: number;
  boundary: { type: "Polygon"; coordinates: number[][][] };
  price: { commodity: string; median_modal: number } | null;
};

const SOIL = "#8d6e4f";
const SOIL_HOVER = "#a9835c";
const PLOT_HEIGHT = 0.12;

// The field as a raised slab of soil, cut to its real shape.
function Plot({ ring, hovered }: { ring: XZ[]; hovered: boolean }) {
  const geometry = useMemo(() => {
    // Shape is drawn in the x/y plane; rotating -90° about x lays it flat with y -> -z.
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: PLOT_HEIGHT, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [ring]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={hovered ? SOIL_HOVER : SOIL} roughness={1} />
    </mesh>
  );
}

// Hundreds of plants drawn in one go (instancing): one geometry, many positions.
function Plants({ spots, crop, plantScale }: { spots: XZ[]; crop: string | null; plantScale: number }) {
  const look = plantLook(crop);
  const body = useRef<THREE.InstancedMesh>(null);
  const top = useRef<THREE.InstancedMesh>(null);

  const shapes = useMemo(() => {
    if (!look) return null;
    if (look.kind === "stalk") return { body: new THREE.ConeGeometry(0.12, 0.7, 5), bodyY: 0.35, top: new THREE.SphereGeometry(0.07, 6, 4), topY: 0.62 };
    if (look.kind === "tree") return { body: new THREE.CylinderGeometry(0.06, 0.08, 0.6, 5), bodyY: 0.3, top: new THREE.SphereGeometry(0.38, 8, 6), topY: 0.8 };
    return { body: new THREE.SphereGeometry(0.22, 7, 5), bodyY: 0.18, top: new THREE.SphereGeometry(0.06, 5, 4), topY: 0.36 };
  }, [look]);

  useLayoutEffect(() => {
    if (!shapes) return;
    const m = new THREE.Matrix4();
    const s = new THREE.Vector3(plantScale, plantScale, plantScale);
    const q = new THREE.Quaternion();
    spots.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, PLOT_HEIGHT + shapes.bodyY * plantScale, z), q, s);
      body.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, PLOT_HEIGHT + shapes.topY * plantScale, z), q, s);
      top.current?.setMatrixAt(i, m);
    });
    if (body.current) body.current.instanceMatrix.needsUpdate = true;
    if (top.current) top.current.instanceMatrix.needsUpdate = true;
  }, [spots, shapes, plantScale]);

  if (!look || !shapes || !spots.length) return null;
  return (
    <>
      <instancedMesh ref={body} args={[shapes.body, undefined, spots.length]}>
        <meshStandardMaterial color={look.kind === "tree" ? "#6d4c41" : look.color} roughness={0.9} />
      </instancedMesh>
      {(look.accent || look.kind === "tree") && (
        <instancedMesh ref={top} args={[shapes.top, undefined, spots.length]}>
          <meshStandardMaterial color={look.kind === "tree" ? look.color : look.accent} roughness={0.8} />
        </instancedMesh>
      )}
    </>
  );
}

function FieldModel({ field, ring, size, hovered, onHover }: {
  field: Farm3DField; ring: XZ[]; size: number; hovered: boolean; onHover: (id: number | null) => void;
}) {
  const router = useRouter();
  // Plants keep a sensible size whatever the field's size on screen.
  const plantScale = plantScaleFor(size);
  const spots = useMemo(() => plantSpots(ring, 0.9 * plantScale), [ring, plantScale]);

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
      <Plot ring={ring} hovered={hovered} />
      <Plants spots={spots} crop={field.crop} plantScale={plantScale} />
    </group>
  );
}

const plantScaleFor = (size: number) => Math.min(1, Math.max(0.25, size / 12));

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
      const behind = v.z > 1;
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
      el.style.visibility = behind ? "hidden" : "visible";
    }
  });
  return null;
}

export default function FarmScene({ fields }: { fields: Farm3DField[] }) {
  const plots = useMemo(() => layoutFields(fields), [fields]);
  const byId = new Map(fields.map((f) => [f.id, f]));
  const [hovered, setHovered] = useState<number | null>(null);
  const labels = useRef(new Map<number, HTMLDivElement>());
  const anchors = useMemo(
    () => plots.map((p) => ({ id: p.id, pos: new THREE.Vector3(p.center[0], 1.4 * plantScaleFor(p.size) + 0.3, p.center[1]) })),
    [plots],
  );
  const d = SCENE_SIZE;

  return (
    // [&_canvas]:touch-pan-y!: the camera controls set touch-action on the canvas; this CSS (!important)
    // wins, so one finger scrolls the page and two-finger gestures still reach the controls.
    <div className="relative isolate h-[360px] w-full overflow-hidden rounded-lg border bg-sky-100 [&_canvas]:touch-pan-y!"
      role="img" aria-label={`3D view of your farm: ${fields.map((f) => `${f.name}${f.crop ? `, ${cropName(f.crop)}` : ""}`).join("; ")}`}>
      {/* frameloop="demand": only redraw when something changes, to save battery. */}
      <Canvas frameloop="demand" camera={{ position: [d * 0.7, d * 0.75, d * 1.1], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={["#e0f2fe"]} />
        {/* Fog fades the grass into the sky, so there's no hard edge at the horizon. */}
        <fog attach="fog" args={["#e0f2fe", d * 1.6, d * 3.2]} />
        <hemisphereLight args={["#ffffff", "#5d7f3a", 1.1]} />
        <directionalLight position={[10, 20, 8]} intensity={1.4} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <circleGeometry args={[d * 4, 64]} />
          <meshStandardMaterial color="#a5c97a" roughness={1} />
        </mesh>
        {plots.map((p) => {
          const f = byId.get(p.id);
          return f ? (
            <FieldModel key={p.id} field={f} ring={p.ring} size={p.size} hovered={hovered === p.id} onHover={setHovered} />
          ) : null;
        })}
        <LabelTracker anchors={anchors} labels={labels} />
        {/* Drag to turn, scroll/pinch to zoom; can't go below the ground or too far away. */}
        {/* On phones one finger scrolls the page; two fingers turn and zoom the farm. */}
        <OrbitControls makeDefault enablePan={false} minDistance={d * 0.3} maxDistance={d * 2}
          maxPolarAngle={Math.PI / 2.2} target={[0, 0, 0]}
          touches={{ ONE: undefined as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }} />
      </Canvas>

      {/* Labels: ordinary HTML on top of the canvas, moved by LabelTracker. */}
      {fields.map((f) => (
        <div key={f.id} ref={(el) => { if (el) labels.current.set(f.id, el); else labels.current.delete(f.id); }}
          className="pointer-events-none absolute top-0 left-0" style={{ visibility: "hidden" }}>
          <div className={`whitespace-nowrap rounded-md border bg-white/90 px-2 py-1 text-xs shadow-sm transition-transform ${hovered === f.id ? "scale-110" : ""}`}>
            <p className="font-semibold">{f.name}</p>
            <p className="text-muted-foreground">
              {f.crop ? `${cropIcon(f.crop)} ${cropName(f.crop)}` : "No crop yet"} · {f.area_hectares} ha
            </p>
            {hovered === f.id && f.price && (
              <p className="text-green-700">Mandi ₹{f.price.median_modal.toLocaleString("en-IN")}/q</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
