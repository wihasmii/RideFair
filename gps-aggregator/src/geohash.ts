/**
 * Geohash Utilities
 *
 * Geohashes encode a lat/lon into a short string that represents a rectangular
 * cell on the map. Nearby locations share a common prefix, which makes them
 * efficient for spatial queries without a full GIS extension.
 *
 * Precision 6 (~1.1km x 0.6km cells) is used for driver matching:
 * - Fine enough to find drivers within walking distance
 * - Coarse enough that each cell contains multiple drivers in a busy area
 */

import ngeohash from 'ngeohash';

const GEOHASH_PRECISION = 6;

/**
 * Encode a lat/lon pair into a geohash string.
 */
export function encode(lat: number, lon: number): string {
  return ngeohash.encode(lat, lon, GEOHASH_PRECISION);
}

/**
 * Get the center geohash plus its 8 neighbors.
 * This 3x3 grid ensures we find drivers near cell boundaries.
 *
 *   [NW] [N] [NE]
 *   [W]  [C] [E]
 *   [SW] [S] [SE]
 */
export function getSearchArea(lat: number, lon: number): string[] {
  const center = encode(lat, lon);
  const neighbors = ngeohash.neighbors(center);

  // neighbors returns [n, ne, e, se, s, sw, w, nw]
  return [center, ...neighbors];
}
