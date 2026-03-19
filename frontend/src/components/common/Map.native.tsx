/**
 * Map Component — Native (iOS/Android)
 *
 * Uses Mapbox MapView with Camera and LocationPuck for real map display.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';

import Mapbox from '@rnmapbox/maps';
import { RIDER_BLUE } from '../../theme/colors';
import type { Coordinates } from '../../services/location';

const { MapView, Camera, LocationPuck } = Mapbox;

export interface MapProps {
  center: Coordinates;
  userLocation?: Coordinates | null;
  accentColor?: string;
  style?: object;
}

export function Map(props: MapProps): React.JSX.Element {
  const { center, style, accentColor = RIDER_BLUE } = props;
  const coords = props.userLocation ?? center;

  // Mapbox uses [lon, lat] for coordinates
  const centerCoord: [number, number] = [coords.lon, coords.lat];

  return (
    <View style={[styles.container, style]}>
      <MapView style={styles.map}>
        <Camera
          centerCoordinate={centerCoord}
          zoomLevel={14}
          animationMode="flyTo"
          animationDuration={500}
        />
        <LocationPuck
          puckBearing="heading"
          puckBearingEnabled
          pulsing={{
            isEnabled: true,
            color: accentColor,
            radius: 'accuracy',
          }}
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 200,
  },
  map: {
    flex: 1,
  },
});
