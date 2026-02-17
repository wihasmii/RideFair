/**
 * GPS Aggregator Server
 *
 * Entry point for the off-chain GPS service. Runs:
 * - Express HTTP server for querying nearby drivers
 * - WebSocket server for receiving real-time GPS pings from drivers
 * - Periodic cleanup job for stale driver locations
 *
 * Both HTTP and WebSocket share the same port (default 3001).
 */

// Load .env before any other imports read process.env
import 'dotenv/config';

import http from 'http';
import express, { Request, Response } from 'express';

import { testConnection, findNearbyDrivers, cleanupStaleLocations, closePool } from './database';
import { getSearchArea } from './geohash';
import { setupWebSocket } from './websocket';

// ============================================================================
// Configuration
// ============================================================================

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const STALE_TTL_SECONDS = parseInt(process.env.STALE_TTL_SECONDS ?? '30', 10);

// How often to run the cleanup job (remove drivers with no GPS ping)
const CLEANUP_INTERVAL_MS = 15_000; // 15 seconds

// ============================================================================
// Express App
// ============================================================================

const app = express();
app.use(express.json());

/**
 * GET /health
 * Quick check that the server is running.
 */
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

/**
 * GET /drivers/nearby?lat=38.9072&lon=-77.0369
 *
 * Returns available drivers within the geohash search area (~3x3 grid of
 * ~1.1km cells). Used by the matching algorithm when a rider requests a ride.
 *
 * The response includes each driver's lat/lon so the frontend (or matching
 * service) can compute exact haversine distances and sort by proximity.
 */
app.get('/drivers/nearby', async (req: Request, res: Response) => {
  const lat = parseFloat(req.query.lat as string);
  const lon = parseFloat(req.query.lon as string);

  if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    res.status(400).json({ error: 'Invalid lat/lon. Expected: ?lat=38.9&lon=-77.0' });
    return;
  }

  try {
    const geohashes = getSearchArea(lat, lon);
    const drivers = await findNearbyDrivers(geohashes, STALE_TTL_SECONDS);
    res.json({ drivers, count: drivers.length });
  } catch (error) {
    console.error('[HTTP] Error finding nearby drivers:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// Server Startup
// ============================================================================

async function start(): Promise<void> {
  // Verify database is reachable before accepting connections
  await testConnection();

  const server = http.createServer(app);

  // Attach WebSocket to the same HTTP server
  setupWebSocket(server);

  // Periodic cleanup: remove drivers who haven't pinged within the TTL
  const cleanupInterval = setInterval(async () => {
    try {
      const removed = await cleanupStaleLocations(STALE_TTL_SECONDS);
      if (removed > 0) {
        console.log(`[Cleanup] Removed ${removed} stale driver location(s)`);
      }
    } catch (error) {
      console.error('[Cleanup] Error:', error);
    }
  }, CLEANUP_INTERVAL_MS);

  // Graceful shutdown: close connections cleanly on SIGTERM/SIGINT
  const shutdown = async () => {
    console.log('\n[Server] Shutting down...');
    clearInterval(cleanupInterval);
    server.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  server.listen(PORT, () => {
    console.log(`[Server] GPS Aggregator running on port ${PORT}`);
    console.log(`[Server] HTTP:      http://localhost:${PORT}/health`);
    console.log(`[Server] WebSocket: ws://localhost:${PORT}`);
    console.log(`[Server] Stale TTL: ${STALE_TTL_SECONDS}s`);
  });
}

start().catch((error) => {
  console.error('[Server] Failed to start:', error);
  process.exit(1);
});
