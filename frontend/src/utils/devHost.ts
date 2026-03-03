/**
 * Development host for local services.
 *
 * Android emulator cannot reach host machine via localhost/127.0.0.1 —
 * it must use 10.0.2.2 (special alias to host loopback).
 * iOS simulator and web use 127.0.0.1.
 */

import { Platform } from 'react-native';

/**
 * Host IP for local services (dfx, GPS aggregator).
 * Use when no env override is set.
 */
export function getLocalHost(): string {
  return Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
}
