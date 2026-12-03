/**
 * Map — Web
 *
 * Interactive Mapbox map for the portfolio demo. Mapbox GL is loaded only here,
 * so native builds keep using @rnmapbox/maps.
 */

import React, { createElement, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RIDER_BLUE } from '../../theme/colors';
import type { Coordinates } from '../../services/location';
import { getMapboxToken, loadMapboxGl, type MapboxMap, type MapboxMarker } from './webMapbox';

export interface MapProps {
  center: Coordinates;
  userLocation?: Coordinates | null;
  accentColor?: string;
  style?: object;
}

export function Map(props: MapProps): React.JSX.Element {
  const { style, accentColor = RIDER_BLUE } = props;
  const coords = props.userLocation ?? props.center;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<MapboxMarker | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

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
        const map = new mapboxgl.Map({
          container: hostRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [coords.lon, coords.lat],
          zoom: 13,
        });
        const marker = new mapboxgl.Marker({ color: accentColor })
          .setLngLat([coords.lon, coords.lat])
          .addTo(map);
        const resize = (): void => {
          map.resize();
        };
        map.on('load', resize);
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        observer?.observe(hostRef.current);
        window.addEventListener('resize', resize);
        mapRef.current = map;
        markerRef.current = marker;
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
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [accentColor]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    const next: [number, number] = [coords.lon, coords.lat];
    marker.setLngLat(next);
    map.flyTo({ center: next, zoom: 13 });
  }, [coords.lat, coords.lon]);

  return (
    <View style={[styles.container, style]}>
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
