/**
 * Database Layer — PostgreSQL connection and driver location queries.
 *
 * This is the persistence layer for real-time driver GPS data.
 * Locations are stored off-chain (not on ICP) because GPS updates
 * happen every 10 seconds — far too frequent and costly for blockchain.
 */

import { Pool } from 'pg';

// ============================================================================
// Connection Pool
// ============================================================================

// Pool reuses connections across requests (default max: 10).
// Each WebSocket message and HTTP request borrows a connection from the pool.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err.message);
});

/**
 * Verify database connectivity. Called once at startup.
 */
export async function testConnection(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    console.log('[DB] Connected to PostgreSQL');
  } finally {
    client.release();
  }
}

// ============================================================================
// Driver Location Operations
// ============================================================================

export interface DriverLocation {
  driverId: string;
  lat: number;
  lon: number;
  geohash: string;
  isAvailable: boolean;
  updatedAt: Date;
}

/**
 * Upsert a driver's location. Called on every GPS ping (~10s interval).
 *
 * Uses INSERT ... ON CONFLICT to atomically create or update.
 * This is the hot path — runs many times per second at scale.
 */
export async function upsertDriverLocation(
  driverId: string,
  lat: number,
  lon: number,
  geohash: string,
  isAvailable: boolean
): Promise<void> {
  await pool.query(
    `INSERT INTO driver_locations (driver_id, lat, lon, geohash, is_available, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (driver_id) DO UPDATE SET
       lat = EXCLUDED.lat,
       lon = EXCLUDED.lon,
       geohash = EXCLUDED.geohash,
       is_available = EXCLUDED.is_available,
       updated_at = NOW()`,
    [driverId, lat, lon, geohash, isAvailable]
  );
}

/**
 * Find nearby available drivers by querying multiple geohash cells.
 *
 * Why multiple cells? A geohash cell is a rectangle. A driver near the
 * edge of one cell might be closer than a driver in the center of the same
 * cell. Querying adjacent cells (the 8 neighbors + center) ensures we
 * don't miss nearby drivers across cell boundaries.
 *
 * The staleTTL filter excludes drivers whose last GPS ping is too old
 * (they likely went offline without sending a disconnect).
 */
export async function findNearbyDrivers(
  geohashes: string[],
  staleTTLSeconds: number
): Promise<DriverLocation[]> {
  const result = await pool.query(
    `SELECT driver_id, lat, lon, geohash, is_available, updated_at
     FROM driver_locations
     WHERE geohash = ANY($1)
       AND is_available = true
       AND updated_at > NOW() - INTERVAL '1 second' * $2`,
    [geohashes, staleTTLSeconds]
  );

  return result.rows.map((row) => ({
    driverId: row.driver_id,
    lat: row.lat,
    lon: row.lon,
    geohash: row.geohash,
    isAvailable: row.is_available,
    updatedAt: row.updated_at,
  }));
}

/**
 * Get all available drivers for sync to location_canister.
 * Returns drivers with is_available=true and updated_at within the TTL window.
 */
export async function getAvailableDriversForSync(
  staleTTLSeconds: number
): Promise<DriverLocation[]> {
  const result = await pool.query(
    `SELECT driver_id, lat, lon, geohash, is_available, updated_at
     FROM driver_locations
     WHERE is_available = true
       AND updated_at > NOW() - INTERVAL '1 second' * $1`,
    [staleTTLSeconds]
  );

  return result.rows.map((row) => ({
    driverId: row.driver_id,
    lat: row.lat,
    lon: row.lon,
    geohash: row.geohash,
    isAvailable: row.is_available,
    updatedAt: row.updated_at,
  }));
}

/**
 * Get a single driver's current location by ID.
 *
 * Returns null if the driver doesn't exist or their last ping is older than
 * staleTTLSeconds. No is_available filter — during an active ride the driver
 * is marked unavailable for new matching but still pings location.
 *
 * Used by GET /drivers/:driverId/location for rider live tracking.
 */
export async function getDriverLocation(
  driverId: string,
  staleTTLSeconds: number
): Promise<DriverLocation | null> {
  const result = await pool.query(
    `SELECT driver_id, lat, lon, geohash, is_available, updated_at
     FROM driver_locations
     WHERE driver_id = $1
       AND updated_at > NOW() - INTERVAL '1 second' * $2`,
    [driverId, staleTTLSeconds]
  );
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  return {
    driverId: row.driver_id,
    lat: row.lat,
    lon: row.lon,
    geohash: row.geohash,
    isAvailable: row.is_available,
    updatedAt: row.updated_at,
  };
}

/**
 * Mark a driver as offline (unavailable). Called on WebSocket disconnect.
 */
export async function setDriverOffline(driverId: string): Promise<void> {
  await pool.query(
    `UPDATE driver_locations SET is_available = false, updated_at = NOW()
     WHERE driver_id = $1`,
    [driverId]
  );
}

/**
 * Remove driver locations older than the TTL.
 * Called periodically by a cleanup interval to prevent table bloat.
 */
export async function cleanupStaleLocations(staleTTLSeconds: number): Promise<number> {
  const result = await pool.query(
    `DELETE FROM driver_locations
     WHERE updated_at < NOW() - INTERVAL '1 second' * $1`,
    [staleTTLSeconds]
  );
  return result.rowCount ?? 0;
}

/**
 * Gracefully close the connection pool. Called on server shutdown.
 */
export async function closePool(): Promise<void> {
  await pool.end();
  console.log('[DB] Connection pool closed');
}
