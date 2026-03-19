/**
 * Open a destination in the user's default map/navigation app.
 * Uses Linking.openURL with platform-appropriate schemes.
 */

import { Linking, Platform } from 'react-native';

/**
 * Open navigation to the given coordinates in the default map app.
 * Falls back to geo: scheme if app-specific schemes fail.
 */
export async function openInMaps(lat: number, lon: number): Promise<boolean> {
  const latStr = lat.toString();
  const lonStr = lon.toString();
  const coordStr = `${latStr},${lonStr}`;

  const urls: string[] = [];

  if (Platform.OS === 'ios') {
    urls.push(`maps://?daddr=${coordStr}`); // Apple Maps
    urls.push(`comgooglemaps://?daddr=${coordStr}`); // Google Maps
  } else if (Platform.OS === 'android') {
    urls.push(`google.navigation:q=${coordStr}`); // Google Maps navigation
    urls.push(`geo:0,0?q=${coordStr}`); // System default
  }

  urls.push(`geo:${coordStr}?q=${coordStr}`); // Universal fallback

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
