"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, Polygon, Tooltip } from "react-leaflet";
import type { FieldRecord } from "@/lib/api";
import { toLatLngs } from "@/lib/geo";
import { FixSizeOnShow, useFreshMapKey } from "./activity-safe";
import { BaseLayers } from "./base-layers";

// Read-only map showing all of the farmer's fields, zoomed to fit them.
export default function FieldsOverviewMap({ fields }: { fields: FieldRecord[] }) {
  const shapes = fields.map((f) => ({ field: f, points: toLatLngs(f.boundary) }));
  const mapKey = useFreshMapKey();

  return (
    <MapContainer
      key={mapKey}
      className="isolate z-0 h-[320px] w-full rounded-lg border" // isolate: keeps Leaflet layers under dialogs
      bounds={shapes.flatMap((s) => s.points)}
      boundsOptions={{ padding: [30, 30], maxZoom: 17 }}
      scrollWheelZoom={false}
    >
      <BaseLayers satelliteFirst />
      <FixSizeOnShow />
      {shapes.map(({ field, points }) => (
        <Polygon key={field.id} positions={points} pathOptions={{ color: "#16a34a", weight: 2 }}>
          <Tooltip sticky>
            {field.name} · {field.area_hectares} ha
          </Tooltip>
        </Polygon>
      ))}
    </MapContainer>
  );
}
