"use client";

import { LayersControl, TileLayer } from "react-leaflet";

// Two backgrounds the farmer can switch between (top-right of the map).
export function BaseLayers({ satelliteFirst = false }: { satelliteFirst?: boolean }) {
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked={!satelliteFirst} name="Map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
      </LayersControl.BaseLayer>
      <LayersControl.BaseLayer checked={satelliteFirst} name="Satellite">
        <TileLayer
          attribution="Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          maxZoom={19}
          // Rural imagery often stops at zoom 17; beyond that, enlarge zoom-17 images
          // instead of showing "Map data not yet available".
          maxNativeZoom={17}
        />
      </LayersControl.BaseLayer>
    </LayersControl>
  );
}
