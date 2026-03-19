/**
 * Mapbox Service
 *
 * Geocoding (address autocomplete) and Directions (distance/duration for fare).
 * Requires EXPO_PUBLIC_MAPBOX_TOKEN in .env
 */

const MAPBOX_BASE = 'https://api.mapbox.com';

function getToken(): string {
  const token =
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_MAPBOX_TOKEN
      ? process.env.EXPO_PUBLIC_MAPBOX_TOKEN
      : '';
  return token;
}

export interface GeocodeFeature {
  id: string;
  place_name: string;
  center: [number, number]; // [lon, lat]
  text: string;
}

export interface GeocodeResponse {
  features: Array<{
    id: string;
    place_name: string;
    center: [number, number];
    text: string;
  }>;
}

/**
 * Forward geocode: search address text → coordinates.
 * Returns up to 5 matches. Use proximity to bias results near user.
 */
export async function searchAddress(
  query: string,
  proximity?: { lon: number; lat: number }
): Promise<GeocodeFeature[]> {
  const token = getToken();
  if (!token || token.trim() === '') {
    return [];
  }

  const encoded = encodeURIComponent(query.trim());
  if (encoded.length === 0) return [];

  let url = `${MAPBOX_BASE}/geocoding/v5/mapbox.places/${encoded}.json?access_token=${token}&limit=5&types=address,place,locality,neighborhood`;
  if (proximity) {
    url += `&proximity=${proximity.lon},${proximity.lat}`;
  }

  const res = await fetch(url);
  if (!res.ok) return [];

  const data: GeocodeResponse = await res.json();
  return data.features.map(f => ({
    id: f.id,
    place_name: f.place_name,
    center: f.center,
    text: f.text,
  }));
}

export interface DirectionsResult {
  distanceKm: number;
  durationSec: number;
}

/**
 * Get driving directions from pickup to dropoff.
 * Returns distance (km) and duration (seconds) for fare calculation.
 */
export async function getDirections(
  pickup: { lat: number; lon: number },
  dropoff: { lat: number; lon: number }
): Promise<DirectionsResult | null> {
  const token = getToken();
  if (!token || token.trim() === '') {
    return null;
  }

  const coords = `${pickup.lon},${pickup.lat};${dropoff.lon},${dropoff.lat}`;
  const url = `${MAPBOX_BASE}/directions/v5/mapbox/driving/${coords}?access_token=${token}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const data = await res.json();
  const route = data.routes?.[0];
  if (!route) return null;

  return {
    distanceKm: route.distance / 1000,
    durationSec: Math.round(route.duration),
  };
}

export interface DirectionsWithGeometryResult {
  distanceKm: number;
  durationSec: number;
  coordinates: [number, number][]; // [lon, lat] for GeoJSON LineString
}

/**
 * Get driving directions with route geometry for polyline display.
 */
export async function getDirectionsWithGeometry(
  pickup: { lat: number; lon: number },
  dropoff: { lat: number; lon: number }
): Promise<DirectionsWithGeometryResult | null> {
  const token = getToken();
  if (!token || token.trim() === '') {
    return null;
  }

  const coords = `${pickup.lon},${pickup.lat};${dropoff.lon},${dropoff.lat}`;
  const url = `${MAPBOX_BASE}/directions/v5/mapbox/driving/${coords}?access_token=${token}&geometries=geojson`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const data = await res.json();
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates) return null;

  return {
    distanceKm: route.distance / 1000,
    durationSec: Math.round(route.duration),
    coordinates: route.geometry.coordinates as [number, number][],
  };
}
