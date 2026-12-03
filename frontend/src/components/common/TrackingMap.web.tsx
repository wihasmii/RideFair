/**
 * TrackingMap — Web
 *
 * Pickup, dropoff, driver, and route on Mapbox GL for the portfolio demo.
 */

import React, { createElement, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DRIVER_GREEN, RIDER_BLUE } from '../../theme/colors';
import { getMapboxToken, loadMapboxGl, type MapboxMap, type MapboxMarker } from './webMapbox';

export interface TrackingMapProps {
  driverLocation: { lat: number; lon: number } | null;
  pickup: { lat: number; lon: number };
  dropoff: { lat: number; lon: number };
  routeCoordinates: [number, number][];
}

export function TrackingMap(props: TrackingMapProps): React.JSX.Element {
  const { driverLocation, pickup, dropoff, routeCoordinates } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markersRef = useRef<MapboxMarker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getMapboxToken();
    if (!token) {
      setError('Map unavailable — Mapbox token missing');
      return;
    }

    let cancelled = false;
    loadMapboxGl()
      .then(mapboxgl => {
        if (cancelled || !hostRef.current) return;
        mapboxgl.accessToken = token;
        const center = driverLocation ?? pickup;
        const map = new mapboxgl.Map({
          container: hostRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [center.lon, center.lat],
          zoom: 13,
        });
        const resize = (): void => {
          map.resize();
        };
        map.on('load', () => {
          resize();
          if (!cancelled) setReady(true);
        });
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        if (hostRef.current) observer?.observe(hostRef.current);
        window.addEventListener('resize', resize);
        mapRef.current = map;
        (hostRef.current as HTMLDivElement & { _mapCleanup?: () => void })._mapCleanup = () => {
          observer?.disconnect();
          window.removeEventListener('resize', resize);
        };
      })
      .catch(() => {
        if (!cancelled) setError('Map failed to load');
      });

    return () => {
      cancelled = true;
      const host = hostRef.current as (HTMLDivElement & { _mapCleanup?: () => void }) | null;
      host?._mapCleanup?.();
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    let cancelled = false;
    loadMapboxGl().then(mapboxgl => {
      if (cancelled) return;
      markersRef.current.forEach(marker => marker.remove());
      const next: MapboxMarker[] = [];
      const add = (lon: number, lat: number, color: string): void => {
        next.push(new mapboxgl.Marker({ color }).setLngLat([lon, lat]).addTo(map));
      };
      add(pickup.lon, pickup.lat, '#424242');
      add(dropoff.lon, dropoff.lat, RIDER_BLUE);
      if (driverLocation) add(driverLocation.lon, driverLocation.lat, DRIVER_GREEN);
      markersRef.current = next;

      const line = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: routeCoordinates.length >= 2 ? routeCoordinates : [],
        },
      };
      const existing = map.getSource('route');
      if (existing) {
        existing.setData(line);
      } else if (routeCoordinates.length >= 2) {
        map.addSource('route', { type: 'geojson', data: line });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          paint: { 'line-color': RIDER_BLUE, 'line-width': 4 },
        });
      }

      const bounds = new mapboxgl.LngLatBounds();
      bounds.extend([pickup.lon, pickup.lat]);
      bounds.extend([dropoff.lon, dropoff.lat]);
      if (driverLocation) bounds.extend([driverLocation.lon, driverLocation.lat]);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 48, maxZoom: 14 });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [ready, driverLocation, pickup, dropoff, routeCoordinates]);

  return (
    <View style={styles.container}>
      {createElement('div', {
        ref: hostRef,
        style: { flex: 1, minHeight: 240, width: '100%', height: '100%' },
      })}
      {error && (
        <View style={styles.errorOverlay}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 240,
  },
  errorOverlay: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#616161',
  },
});
