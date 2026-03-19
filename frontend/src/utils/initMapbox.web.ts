/**
 * Mapbox init — Web: no-op (MapView not used on web).
 * Prevents @rnmapbox/maps from being bundled on web, avoiding
 * the mapbox-gl.css resolution error.
 */
export function initMapbox(_token: string): void {
  // No-op on web
}
