/**
 * Load Mapbox GL JS from CDN on web only.
 * Kept out of the shared app entry so native builds never pull mapbox-gl CSS.
 */

const CSS_URL = 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.css';
const JS_URL = 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.js';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface MapboxMarker {
  setLngLat(lngLat: [number, number]): MapboxMarker;
  addTo(map: MapboxMap): MapboxMarker;
  remove(): void;
}

export interface MapboxMap {
  remove(): void;
  resize(): void;
  flyTo(options: { center: [number, number]; zoom?: number }): void;
  fitBounds(bounds: { isEmpty(): boolean }, options?: { padding?: number; maxZoom?: number }): void;
  on(event: 'load' | 'idle', handler: () => void): void;
  addSource(id: string, source: object): void;
  addLayer(layer: object): void;
  getSource(id: string): { setData: (data: object) => void } | undefined;
  isStyleLoaded(): boolean;
}

export interface MapboxGl {
  accessToken: string;
  Map: new (options: {
    container: HTMLElement;
    style: string;
    center: [number, number];
    zoom: number;
  }) => MapboxMap;
  Marker: new (options?: { color?: string }) => MapboxMarker;
  LngLatBounds: new () => {
    extend(lngLat: [number, number]): void;
    isEmpty(): boolean;
  };
}

declare global {
  interface Window {
    mapboxgl?: MapboxGl;
  }
}

let loading: Promise<MapboxGl> | null = null;

function injectCss(): void {
  if (document.querySelector(`link[href="${CSS_URL}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_URL;
  document.head.appendChild(link);
}

export function loadMapboxGl(): Promise<MapboxGl> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Mapbox GL is web-only'));
  }
  if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
  if (loading) return loading;

  injectCss();
  loading = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${JS_URL}"]`);
    const finish = (): void => {
      if (window.mapboxgl) resolve(window.mapboxgl);
      else reject(new Error('Mapbox GL failed to load'));
    };
    if (existing) {
      existing.addEventListener('load', finish);
      finish();
      return;
    }
    const script = document.createElement('script');
    script.src = JS_URL;
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error('Mapbox GL failed to load'));
    document.head.appendChild(script);
  });
  return loading;
}

export function getMapboxToken(): string {
  return typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_MAPBOX_TOKEN
    ? process.env.EXPO_PUBLIC_MAPBOX_TOKEN
    : '';
}
