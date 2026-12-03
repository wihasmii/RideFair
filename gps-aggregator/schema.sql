CREATE TABLE IF NOT EXISTS driver_locations (
  driver_id TEXT PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  geohash TEXT NOT NULL,
  is_available BOOLEAN NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_driver_locations_updated_at
  ON driver_locations (updated_at);

CREATE INDEX IF NOT EXISTS idx_driver_locations_geohash
  ON driver_locations (geohash);
