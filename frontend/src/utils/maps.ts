/**
 * Open a destination in the user's default map/navigation app.
 * Uses Linking.openURL with platform-appropriate schemes.
 */

import { Linking, Platform } from 'react-native';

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
  const dest = `${lat},${lon}`;
  const originStr = origin ? `${origin.lat},${origin.lon}` : null;
  const webUrl = originStr
    ? `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${dest}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;

  const urls: string[] = [];

  if (Platform.OS === 'ios') {
    if (originStr) {
      urls.push(`maps://?saddr=${originStr}&daddr=${dest}`);
      urls.push(`comgooglemaps://?saddr=${originStr}&daddr=${dest}`);
    } else {
      urls.push(`maps://?daddr=${dest}`);
      urls.push(`comgooglemaps://?daddr=${dest}`);
    }
  } else if (Platform.OS === 'android' && !originStr) {
    urls.push(`google.navigation:q=${dest}`);
    urls.push(`geo:0,0?q=${dest}`);
  } else if (Platform.OS === 'web') {
    urls.push(webUrl);
  }

  if (!originStr) {
    urls.push(`geo:${dest}?q=${dest}`);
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
