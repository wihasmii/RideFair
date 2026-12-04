/**
 * Open a destination in the user's default map/navigation app.
 * Uses Linking.openURL with platform-appropriate schemes.
 */

import { Linking, Platform } from 'react-native';

const SAME_POINT_EPSILON = 0.0003; // ~30 m

function isSamePoint(a: { lat: number; lon: number }, b: { lat: number; lon: number }): boolean {
  return (
    Math.abs(a.lat - b.lat) < SAME_POINT_EPSILON && Math.abs(a.lon - b.lon) < SAME_POINT_EPSILON
  );
}

/**
 * Nudge a point ~120 m north so map apps still get a start that differs from the destination.
 */
function nudgeOrigin(origin: { lat: number; lon: number }): { lat: number; lon: number } {
  return {
    lat: origin.lat + 0.0011,
    lon: origin.lon,
  };
}

/**
 * Open navigation to the given coordinates in the default map app.
 * When origin is set, directions start there instead of device GPS.
 * Falls back to geo: scheme if app-specific schemes fail.
 */
export async function openInMaps(
  lat: number,
  lon: number,
  origin?: { lat: number; lon: number }
): Promise<boolean> {
  const dest = { lat, lon };
  let resolvedOrigin = origin;
  if (resolvedOrigin && isSamePoint(resolvedOrigin, dest)) {
    // Google Maps rejects routes when start and end resolve to the same place
    // (easy to hit with demo GPS spoofing or a pickup that matches the driver).
    resolvedOrigin = nudgeOrigin(resolvedOrigin);
  }

  const destStr = `${dest.lat},${dest.lon}`;
  const originStr = resolvedOrigin ? `${resolvedOrigin.lat},${resolvedOrigin.lon}` : null;
  const webUrl = originStr
    ? `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${destStr}&travelmode=driving`;

  const urls: string[] = [];

  if (Platform.OS === 'ios') {
    if (originStr) {
      urls.push(`maps://?saddr=${originStr}&daddr=${destStr}`);
      urls.push(`comgooglemaps://?saddr=${originStr}&daddr=${destStr}`);
    } else {
      urls.push(`maps://?daddr=${destStr}`);
      urls.push(`comgooglemaps://?daddr=${destStr}`);
    }
  } else if (Platform.OS === 'android' && !originStr) {
    urls.push(`google.navigation:q=${destStr}`);
    urls.push(`geo:0,0?q=${destStr}`);
  } else if (Platform.OS === 'web') {
    urls.push(webUrl);
  }

  if (!originStr) {
    urls.push(`geo:${destStr}?q=${destStr}`);
  }
  urls.push(webUrl);

  for (const url of urls) {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        return true;
      }
    } catch {
      // Try next URL
    }
  }

  return false;
}
