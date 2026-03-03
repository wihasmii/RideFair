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

function getGpsAggregatorBaseUrl(): string {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GPS_AGGREGATOR_HTTP_URL) {
    return process.env.EXPO_PUBLIC_GPS_AGGREGATOR_HTTP_URL;
  }
  // On web with dev proxy: use /gps so requests go through proxy to aggregator
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/gps`;
  }
  return `http://${getLocalHost()}:3001`;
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
    const res = await fetch(url);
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
    // Network error, JSON parse error, etc. — treat as no drivers so user gets a message
    const message = err instanceof Error ? err.message : String(err);
    try {
      await setNoDriversAvailable(rideId);
    } catch {
      // Ignore — canister might be unreachable too
    }
    return { matched: false, error: message };
  }
}
