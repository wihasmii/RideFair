/**
 * TrackingMap — Web fallback
 * Shows placeholder; full map on native only.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export interface TrackingMapProps {
  driverLocation: { lat: number; lon: number } | null;
  pickup: { lat: number; lon: number };
  dropoff: { lat: number; lon: number };
  routeCoordinates: [number, number][];
}

export function TrackingMap(_props: TrackingMapProps): React.JSX.Element {
  return (
    <View style={styles.container}>
      <View style={styles.fallback}>
        <Text style={styles.hint}>Live tracking on iOS/Android</Text>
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
  hint: {
    fontSize: 14,
    color: '#757575',
  },
});
