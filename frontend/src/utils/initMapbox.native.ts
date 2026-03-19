/**
 * Mapbox init — Native: set access token for MapView.
 */
import Mapbox from '@rnmapbox/maps';

export function initMapbox(token: string): void {
  if (token && Mapbox?.setAccessToken) {
    Mapbox.setAccessToken(token);
  }
}
