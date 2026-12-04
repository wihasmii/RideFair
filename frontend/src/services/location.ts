/**
 * Location Service
 *
 * Handles GPS permissions and current position.
 * Uses expo-location (works on iOS, Android, and web via browser geolocation).
 */

import * as Location from 'expo-location';

import { getDemoLocation } from './demoLocation';

export interface Coordinates {
  lat: number;
  lon: number;
}

export type LocationError = 'permission_denied' | 'unavailable' | 'timeout' | 'unknown';

export interface LocationResult {
  ok: true;
  coords: Coordinates;
}

export interface LocationErrorResult {
  ok: false;
  error: LocationError;
}

export type GetLocationResult = LocationResult | LocationErrorResult;

let lastKnownPosition: Coordinates | null = null;

/**
 * Best position available without waiting: the demo override, else the last
 * successful fix this session. Lets a remounted map open in the right place.
 */
export function getLastKnownPosition(): Coordinates | null {
  return getDemoLocation() ?? lastKnownPosition;
}

/**
 * Request location permission (when in use).
 * Returns true if granted, false otherwise.
 */
export async function requestPermissions(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === Location.PermissionStatus.GRANTED;
}

/**
 * Check if location permission is already granted.
 */
export async function hasPermission(): Promise<boolean> {
  const { status } = await Location.getForegroundPermissionsAsync();
  return status === Location.PermissionStatus.GRANTED;
}

/**
 * Get the user's current position.
 * Call requestPermissions() first if you haven't already.
 */
export async function getCurrentPosition(): Promise<GetLocationResult> {
  const demo = getDemoLocation();
  if (demo) {
    return { ok: true, coords: demo };
  }

  try {
    const granted = await hasPermission();
    if (!granted) {
      return { ok: false, error: 'permission_denied' };
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    lastKnownPosition = {
      lat: location.coords.latitude,
      lon: location.coords.longitude,
    };
    return { ok: true, coords: lastKnownPosition };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('permission') || message.includes('denied')) {
      return { ok: false, error: 'permission_denied' };
    }
    if (message.includes('timeout') || message.includes('timed out')) {
      return { ok: false, error: 'timeout' };
    }
    return { ok: false, error: 'unavailable' };
  }
}
