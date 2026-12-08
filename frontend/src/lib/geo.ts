// Leaflet uses [lat, lng]; GeoJSON (what the backend stores) uses [lng, lat].
export type LatLng = [number, number];

export type GeoPolygon = { type: "Polygon"; coordinates: number[][][] };

export function toGeoJSON(points: LatLng[]): GeoPolygon {
  const ring = points.map(([lat, lng]) => [lng, lat]);
  return { type: "Polygon", coordinates: [[...ring, ring[0]]] }; // close the ring
}

export function toLatLngs(polygon: GeoPolygon): LatLng[] {
  return polygon.coordinates[0].slice(0, -1).map(([lng, lat]) => [lat, lng]);
}

// Rough area while drawing (the backend calculates the official value).
export function approxHectares(points: LatLng[]): number {
  if (points.length < 3) return 0;
  const R = 6378137;
  const rad = Math.PI / 180;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const [lat1, lng1] = points[i];
    const [lat2, lng2] = points[(i + 1) % points.length];
    total += (lng2 - lng1) * rad * (2 + Math.sin(lat1 * rad) + Math.sin(lat2 * rad));
  }
  return Math.abs((total * R * R) / 2) / 10_000;
}
