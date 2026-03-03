/**
 * WebSocket Handler — Real-time GPS updates from drivers.
 *
 * Protocol:
 * 1. Driver connects to ws://host:port
 * 2. Driver sends JSON messages every ~10 seconds:
 *    { "type": "location", "driverId": "<ICP Principal>", "lat": 38.9072, "lon": -77.0369 }
 * 3. On going offline:
 *    { "type": "offline", "driverId": "<ICP Principal>" }
 * 4. On disconnect, the driver is automatically marked unavailable.
 *
 * driverId must be a valid ICP Principal string (e.g. from identity.getPrincipal().toText()).
 *
 * Why WebSocket instead of HTTP polling?
 * - Lower latency: no connection overhead per update
 * - Server knows immediately when a driver disconnects
 * - Bidirectional: we can push ride requests to drivers later
 */

import { Principal } from '@dfinity/principal';
import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';

import { upsertDriverLocation, setDriverOffline } from './database';
import { removeDriverFromCanister } from './locationCanister';
import { encode } from './geohash';

/**
 * Validate that driverId is a valid ICP Principal string.
 */
function isValidPrincipal(driverId: string): boolean {
  try {
    Principal.fromText(driverId);
    return true;
  } catch {
    return false;
  }
}

// Track which driver is on which socket, so we can mark them
// offline on disconnect even if they didn't send an "offline" message.
const socketDriverMap = new Map<WebSocket, string>();

// ============================================================================
// Message Types
// ============================================================================

interface LocationMessage {
  type: 'location';
  driverId: string;
  lat: number;
  lon: number;
}

interface OfflineMessage {
  type: 'offline';
  driverId: string;
}

type DriverMessage = LocationMessage | OfflineMessage;

/**
 * Validate and parse an incoming message.
 * Returns null if the message is malformed or driverId is not a valid ICP Principal.
 */
function parseMessage(data: string): DriverMessage | null {
  try {
    const msg = JSON.parse(data) as Record<string, unknown>;

    if (msg.type === 'location') {
      if (
        typeof msg.driverId === 'string' &&
        isValidPrincipal(msg.driverId) &&
        typeof msg.lat === 'number' &&
        typeof msg.lon === 'number' &&
        msg.lat >= -90 && msg.lat <= 90 &&
        msg.lon >= -180 && msg.lon <= 180
      ) {
        return msg as unknown as LocationMessage;
      }
    }

    if (msg.type === 'offline') {
      if (typeof msg.driverId === 'string' && isValidPrincipal(msg.driverId)) {
        return msg as unknown as OfflineMessage;
      }
    }

    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// WebSocket Server Setup
// ============================================================================

/**
 * Attach a WebSocket server to an existing HTTP server.
 * This lets Express and WebSocket share the same port.
 */
export function setupWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('[WS] Driver connected');

    ws.on('message', async (raw) => {
      const msg = parseMessage(raw.toString());
      if (!msg) {
        ws.send(
          JSON.stringify({
            error: 'Invalid message format. driverId must be a valid ICP Principal.',
          })
        );
        return;
      }

      try {
        if (msg.type === 'location') {
          const geohash = encode(msg.lat, msg.lon);
          await upsertDriverLocation(msg.driverId, msg.lat, msg.lon, geohash, true);

          // Track this socket → driver mapping for disconnect cleanup
          socketDriverMap.set(ws, msg.driverId);

          ws.send(JSON.stringify({ status: 'ok', geohash }));
        }

        if (msg.type === 'offline') {
          await setDriverOffline(msg.driverId);
          const removeResult = await removeDriverFromCanister(msg.driverId);
          if ('err' in removeResult) {
            console.warn(`[WS] Could not remove driver from canister: ${removeResult.err}`);
          }
          socketDriverMap.delete(ws);
          ws.send(JSON.stringify({ status: 'ok', offline: true }));
        }
      } catch (error) {
        console.error('[WS] Error handling message:', error);
        ws.send(JSON.stringify({ error: 'Internal server error' }));
      }
    });

    ws.on('close', async () => {
      const driverId = socketDriverMap.get(ws);
      if (driverId) {
        console.log(`[WS] Driver ${driverId} disconnected — marking offline`);
        await setDriverOffline(driverId).catch((err) =>
          console.error('[WS] Failed to mark driver offline:', err)
        );
        const removeResult = await removeDriverFromCanister(driverId);
        if ('err' in removeResult) {
          console.warn(`[WS] Could not remove driver from canister: ${removeResult.err}`);
        }
        socketDriverMap.delete(ws);
      }
    });

    ws.on('error', (err) => {
      console.error('[WS] Socket error:', err.message);
    });
  });

  console.log('[WS] WebSocket server attached');
  return wss;
}
