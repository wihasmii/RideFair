/**
 * TrackingMap — Native (iOS/Android)
 * Map centered on driver with route polyline.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';

import Mapbox from '@rnmapbox/maps';
import { RIDER_BLUE } from '../../theme/colors';

const { MapView, Camera, ShapeSource, LineLayer, PointAnnotation } = Mapbox;

export interface TrackingMapProps {
  driverLocation: { lat: number; lon: number } | null;
  pickup: { lat: number; lon: number };
  dropoff: { lat: number; lon: number };
  routeCoordinates: [number, number][];
}

export function TrackingMap(props: TrackingMapProps): React.JSX.Element {
  const { driverLocation, pickup, dropoff, routeCoordinates } = props;

  const center = driverLocation ?? pickup;
  const centerCoord: [number, number] = [center.lon, center.lat];

  const routeShape =
    routeCoordinates.length >= 2
      ? {
          type: 'Feature' as const,
          properties: {} as Record<string, unknown>,
          geometry: {
            type: 'LineString' as const,
            coordinates: routeCoordinates,
          },
        }
      : null;

  return (
    <View style={styles.container}>
      <MapView style={styles.map}>
        <Camera
          centerCoordinate={centerCoord}
          zoomLevel={14}
          animationMode="flyTo"
          animationDuration={300}
        />
        {routeShape && (
          <ShapeSource id="route-source" shape={routeShape}>
            <LineLayer
              id="route-line"
              style={{
                lineColor: RIDER_BLUE,
                lineWidth: 4,
              }}
            />
          </ShapeSource>
        )}
        {driverLocation && (
          <PointAnnotation id="driver-marker" coordinate={[driverLocation.lon, driverLocation.lat]}>
            <View style={styles.driverMarker} />
          </PointAnnotation>
        )}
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
  driverMarker: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: RIDER_BLUE,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
