"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polygon, Polyline, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/lib/geo";
import { FixSizeOnShow, useFreshMapKey } from "./activity-safe";
import { BaseLayers } from "./base-layers";

const INDIA_CENTER: LatLng = [21.0, 78.9];

type Props = {
  points: LatLng[];
  onAddPoint: (p: LatLng) => void;
  flyTo?: LatLng | null; // set by "Use my location"
};

// Each tap/click on the map adds one corner of the field.
function ClickToAdd({ onAddPoint }: { onAddPoint: Props["onAddPoint"] }) {
  useMapEvents({
    click: (e) => onAddPoint([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

// Moves the map when the farmer asks for their location.
function FlyTo({ target }: { target?: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 17);
  }, [map, target]);
  return null;
}

export default function FieldDrawMap({ points, onAddPoint, flyTo }: Props) {
  // When editing, start zoomed in on the existing field; otherwise show India.
  const hasShape = points.length >= 3;
  const mapKey = useFreshMapKey();

  return (
    <MapContainer
      key={mapKey}
      className="isolate z-0 h-[420px] w-full rounded-lg border" // isolate: keeps Leaflet layers under dialogs
      {...(hasShape
        ? { bounds: points, boundsOptions: { padding: [30, 30] } }
        : { center: INDIA_CENTER, zoom: 5 })}
      scrollWheelZoom
    >
      <BaseLayers satelliteFirst />
      <FixSizeOnShow />
      <ClickToAdd onAddPoint={onAddPoint} />
      <FlyTo target={flyTo} />

      {points.length >= 3 ? (
        <Polygon positions={points} pathOptions={{ color: "#16a34a", weight: 3 }} />
      ) : (
        points.length === 2 && <Polyline positions={points} pathOptions={{ color: "#16a34a" }} />
      )}
      {points.map((p, i) => (
        <CircleMarker
          key={i}
          center={p}
          radius={6}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}
        />
      ))}
    </MapContainer>
  );
}
