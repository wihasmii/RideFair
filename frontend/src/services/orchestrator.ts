/**
 * Matching Orchestrator (B1 — Frontend-driven)
 *
 * Runs after requestRide succeeds. Fetches nearby drivers from GPS aggregator,
 * calls location_canister.findNearestDriver to sort by distance, then
 * ride_canister.matchDriver to assign the nearest driver.
 *
 * For production: consider B2 (backend orchestrator) for retries, timeouts,
 * and push-based driver notification.
 */

import { Platform } from 'react-native';

import { findNearestDriver, matchDriver, setNoDriversAvailable } from './icp';
import { getLocalHost } from '../utils/devHost';

const FETCH_TIMEOUT_MS = 15_000;

function getGpsAggregatorBaseUrl(): string {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GPS_AGGREGATOR_HTTP_URL) {
    return process.env.EXPO_PUBLIC_GPS_AGGREGATOR_HTTP_URL;
  }
  // On web with dev proxy: use /gps so requests go through proxy to aggregator.
  // web:dev runs Expo on 8082 and CORS proxy on 8081 (same pattern as icp.ts).
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    if (port === '8082') {
      return `${protocol}//${hostname}:8081/gps`;
    }
    return `${window.location.origin}/gps`;
  }
  return `http://${getLocalHost()}:3001`;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

interface NearbyDriver {
  driverId: string;
  lat: number;
  lon: number;
  geohash: string;
  isAvailable: boolean;
  updatedAt: string;
}

interface NearbyResponse {
  drivers: NearbyDriver[];
  count: number;
}

/**
 * Run matching orchestration after a ride is requested.
 * Fetches nearby drivers, finds nearest via location_canister, matches driver.
 *
 * @param rideId - ride ID from requestRide
 * @param pickup - pickup location { lat, lon }
 * @returns true if matched, false if no drivers available
 */
export async function runMatching(
  rideId: string,
  pickup: { lat: number; lon: number }
): Promise<{ matched: boolean; error?: string }> {
  const baseUrl = getGpsAggregatorBaseUrl();
  const url = `${baseUrl}/drivers/nearby?lat=${pickup.lat}&lon=${pickup.lon}`;

  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      // Aggregator unreachable (e.g. not running) — treat as no drivers
      await setNoDriversAvailable(rideId);
      return { matched: false, error: `GPS aggregator error: ${res.status}` };
    }

    const data = (await res.json()) as NearbyResponse;

    if (!data.drivers || data.drivers.length === 0) {
      await setNoDriversAvailable(rideId);
      return { matched: false };
    }

    const candidateIds = data.drivers.map(d => d.driverId);
    const nearestIds = await findNearestDriver(pickup, candidateIds);

    if (nearestIds.length === 0) {
      await setNoDriversAvailable(rideId);
      return { matched: false };
    }

    const driverId = nearestIds[0];
    await matchDriver(rideId, driverId);
    return { matched: true };
  } catch (err) {
    // Network error, JSON parse error, timeout, etc. — treat as no drivers so user gets a message
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'GPS aggregator timed out'
        : err instanceof Error
          ? err.message
          : String(err);
    try {
      await setNoDriversAvailable(rideId);
    } catch {
      // Ignore — canister might be unreachable too
    }
    return { matched: false, error: message };
  }
}
