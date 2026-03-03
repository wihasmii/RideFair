/**
 * Map Component
 *
 * Phase A: Placeholder that shows user location.
 * Mapbox MapView requires `expo prebuild` + dev build (not Expo Go).
 * On native dev build: can swap to Mapbox MapView in a follow-up.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RIDER_BLUE } from '../../theme/colors';
import type { Coordinates } from '../../services/location';

export interface MapProps {
  /** Center of the map (camera position) */
  center: Coordinates;
  /** User's current location — for now shown as badge */
  userLocation?: Coordinates | null;
  /** Accent color for location dot (default: RIDER_BLUE) */
  accentColor?: string;
  /** Optional style override */
  style?: object;
}

export function Map(props: MapProps): React.JSX.Element {
  const { center, style, accentColor = RIDER_BLUE } = props;
  const coords = props.userLocation ?? center;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.fallback}>
        <View style={styles.badge}>
          <View style={[styles.dot, { backgroundColor: accentColor }]} />
          <Text style={styles.coords}>
            {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
          </Text>
          <Text style={styles.hint}>Map in iOS/Android build</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 200,
  },
  fallback: {
    flex: 1,
    backgroundColor: '#E8E8E8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  coords: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
  },
  hint: {
    fontSize: 12,
    color: '#757575',
  },
});
