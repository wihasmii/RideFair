/**
 * GPS Aggregator Client
 *
 * WebSocket client that sends driver location to the off-chain GPS aggregator
 * when the driver is online. Used for ride matching (location_canister queries
 * the aggregator for nearby drivers).
 *
 * Protocol:
 * - Connect to ws://host:port
 * - Send { type: "location", driverId, lat, lon } every ~10 seconds
 * - On going offline: send { type: "offline", driverId }, then disconnect
 *
 * driverId must be a valid ICP Principal string (e.g. from useAuthStore.principal).
 */

import { Platform } from 'react-native';

import { getCurrentPosition } from './location';
import { getLocalHost } from '../utils/devHost';

const PING_INTERVAL_MS = 10_000; // ~10 seconds

function getWebSocketUrl(): string {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GPS_AGGREGATOR_WS_URL) {
    return process.env.EXPO_PUBLIC_GPS_AGGREGATOR_WS_URL;
  }
  // On web with dev proxy: route WS through :8081/gps (same pattern as orchestrator HTTP).
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    const wsProtocol = protocol === 'https:' ? 'wss:' : 'ws:';
    if (port === '8082') {
      return `${wsProtocol}//${hostname}:8081/gps`;
    }
    return `${wsProtocol}//${hostname}${port ? `:${port}` : ''}/gps`;
  }
  return `ws://${getLocalHost()}:3001`;
}

let ws: WebSocket | null = null;
let intervalId: ReturnType<typeof setInterval> | null = null;
let currentDriverId: string | null = null;

/**
 * Send a location update to the GPS aggregator.
 * No-op if not connected or driverId doesn't match.
 */
async function sendLocation(driverId: string): Promise<void> {
  if (!ws || ws.readyState !== WebSocket.OPEN || currentDriverId !== driverId) {
    return;
  }

  const result = await getCurrentPosition();
  if (!result.ok) {
    console.warn('[GPS Aggregator] Failed to get location:', result.error);
    return;
  }

  const msg = {
    type: 'location',
    driverId,
    lat: result.coords.lat,
    lon: result.coords.lon,
  };
  ws.send(JSON.stringify(msg));
}

/**
 * Start sending GPS pings to the aggregator.
 * Connects WebSocket and sends location every ~10 seconds.
 *
 * @param driverId - ICP Principal string (e.g. from useAuthStore.principal)
 */
export function start(driverId: string): void {
  if (!driverId) {
    console.warn('[GPS Aggregator] Cannot start: driverId is empty');
    return;
  }

  stop();

  const url = getWebSocketUrl();
  try {
    ws = new WebSocket(url);
    currentDriverId = driverId;
  } catch (err) {
    console.error('[GPS Aggregator] Failed to create WebSocket:', err);
    return;
  }

  ws.onopen = () => {
    console.log('[GPS Aggregator] Connected');
    // Send first location immediately
    sendLocation(driverId);
    // Then every ~10 seconds
    intervalId = setInterval(() => sendLocation(driverId), PING_INTERVAL_MS);
  };

  ws.onerror = event => {
    console.warn('[GPS Aggregator] WebSocket error:', event);
  };

  ws.onclose = () => {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    ws = null;
    currentDriverId = null;
    console.log('[GPS Aggregator] Disconnected');
  };
}

/**
 * Stop sending GPS pings. Sends "offline" message, then disconnects.
 */
/** Send one location ping immediately (for demo-location changes while online). */
export function pingNow(): void {
  if (currentDriverId) {
    void sendLocation(currentDriverId);
  }
}

export function stop(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }

  if (ws && ws.readyState === WebSocket.OPEN && currentDriverId) {
    const msg = { type: 'offline', driverId: currentDriverId };
    ws.send(JSON.stringify(msg));
  }

  if (ws) {
    ws.close();
    ws = null;
  }
  currentDriverId = null;
}
