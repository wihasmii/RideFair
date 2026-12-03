/**
 * Demo location override for the web portfolio demo.
 *
 * Two browsers on one laptop share device GPS, so rider and driver cannot
 * sit in different places. Each browser profile stores its own override.
 * Riders pick a landmark. Drivers pick a point about 0.5 km from that landmark
 * so matching still finds them.
 */

import type { Coordinates } from './location';

const STORAGE_KEY = 'ridefair.demoLocation';
const EVENT = 'ridefair-demo-location';

/** ~0.55 km north-northwest — same or neighboring geohash cell as the landmark. */
const NEAR_LAT_OFFSET = 0.0045;
const NEAR_LON_OFFSET = -0.0025;

export type DemoLocationRole = 'rider' | 'driver';

export interface DemoLocationPreset {
  id: string;
  label: string;
  coords: Coordinates;
}

interface DemoPlace {
  id: string;
  label: string;
  coords: Coordinates;
}

const PLACES: DemoPlace[] = [
  { id: 'dupont', label: 'Dupont Circle', coords: { lat: 38.9097, lon: -77.0434 } },
  {
    id: 'arlington-cemetery',
    label: 'Arlington Cemetery',
    coords: { lat: 38.8783, lon: -77.0687 },
  },
  { id: 'navy-yard', label: 'Navy Yard', coords: { lat: 38.8765, lon: -77.0054 } },
  { id: 'national-mall', label: 'National Mall', coords: { lat: 38.8895, lon: -77.0353 } },
  { id: 'georgetown', label: 'Georgetown', coords: { lat: 38.9052, lon: -77.0633 } },
  { id: 'union-station', label: 'Union Station', coords: { lat: 38.8971, lon: -77.0064 } },
];

function nearLandmark(coords: Coordinates): Coordinates {
  return {
    lat: coords.lat + NEAR_LAT_OFFSET,
    lon: coords.lon + NEAR_LON_OFFSET,
  };
}

export const RIDER_DEMO_LOCATIONS: DemoLocationPreset[] = PLACES.map(place => ({
  id: place.id,
  label: place.label,
  coords: place.coords,
}));

export const DRIVER_DEMO_LOCATIONS: DemoLocationPreset[] = PLACES.map(place => ({
  id: `near-${place.id}`,
  label: `Near ${place.label}`,
  coords: nearLandmark(place.coords),
}));

export function presetsForRole(role: DemoLocationRole): DemoLocationPreset[] {
  return role === 'driver' ? DRIVER_DEMO_LOCATIONS : RIDER_DEMO_LOCATIONS;
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getDemoLocation(): Coordinates | null {
  if (!canUseStorage()) return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'lat' in parsed &&
      'lon' in parsed &&
      typeof (parsed as { lat: unknown }).lat === 'number' &&
      typeof (parsed as { lon: unknown }).lon === 'number'
    ) {
      return {
        lat: (parsed as { lat: number }).lat,
        lon: (parsed as { lon: number }).lon,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function setDemoLocation(coords: Coordinates | null): void {
  if (!canUseStorage()) return;
  if (coords) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(coords));
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeDemoLocation(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function presetIdFor(coords: Coordinates | null, role: DemoLocationRole): string | null {
  if (!coords) return null;
  const match = presetsForRole(role).find(
    preset =>
      Math.abs(preset.coords.lat - coords.lat) < 0.0001 &&
      Math.abs(preset.coords.lon - coords.lon) < 0.0001
  );
  return match?.id ?? null;
}
