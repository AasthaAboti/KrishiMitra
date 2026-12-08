"""Small geometry helpers for field polygons (no GIS library needed)."""

import math

EARTH_RADIUS_M = 6_378_137  # WGS84, the same Earth model the map uses


def polygon_area_m2(ring: list[list[float]]) -> float:
    """Area of a closed ring of [lng, lat] points on the Earth's surface, in square metres.

    Spherical formula (same as Mapbox/Turf): accurate to well under 1% for farm-sized fields.
    """
    total = 0.0
    for (lng1, lat1), (lng2, lat2) in zip(ring, ring[1:]):
        total += math.radians(lng2 - lng1) * (
            2 + math.sin(math.radians(lat1)) + math.sin(math.radians(lat2))
        )
    return abs(total * EARTH_RADIUS_M**2 / 2)


def ring_center(ring: list[list[float]]) -> tuple[float, float]:
    """Average of the corner points (last point repeats the first, so skip it). Returns (lat, lng)."""
    pts = ring[:-1]
    return (
        sum(p[1] for p in pts) / len(pts),
        sum(p[0] for p in pts) / len(pts),
    )
