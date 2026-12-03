/**
 * Driver active ride screen — shown when ride is #driverEnRoute or #inProgress.
 * Navigate buttons open default map app; Start/Complete ride wire to ICP.
 * Proximity prompts when driver is within 50m of pickup/dropoff.
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { openInMaps } from '../../utils/maps';
import { haversineDistance } from '../../utils/distance';
import { getDirections } from '../../services/mapbox';
import { getCurrentPosition } from '../../services/location';
import { useDriverRidesStore } from '../../store/useDriverRidesStore';
import { useAuthStore } from '../../store/useAuthStore';
import { DRIVER_GREEN, TEXT_PRIMARY } from '../../theme/colors';
import type { DriverStackParamList } from '../../navigation/DriverStack';

const ARRIVAL_THRESHOLD_METERS = 50;
const PROXIMITY_CHECK_INTERVAL_MS = 12000;
const PROMPT_COOLDOWN_MS = 60000;

export function DriverEnRouteScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<DriverStackParamList>>();
  const principal = useAuthStore(s => s.principal);
  const activeRide = useDriverRidesStore(s => s.activeRide);
  const refreshRides = useDriverRidesStore(s => s.refreshRides);
  const startRide = useDriverRidesStore(s => s.startRide);
  const completeRide = useDriverRidesStore(s => s.completeRide);
  const isStartingRide = useDriverRidesStore(s => s.isStartingRide);
  const isCompletingRide = useDriverRidesStore(s => s.isCompletingRide);
  const error = useDriverRidesStore(s => s.error);

  const lastPromptTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!principal) return;
    const id = setInterval(() => refreshRides(principal), 3000);
    return () => clearInterval(id);
  }, [principal, refreshRides]);

  const handleNavigateToPickup = useCallback(async () => {
    if (!activeRide) return;
    const here = await getCurrentPosition();
    await openInMaps(
      activeRide.pickup.lat,
      activeRide.pickup.lon,
      here.ok ? here.coords : undefined
    );
  }, [activeRide]);

  const handleNavigateToDropoff = useCallback(() => {
    if (!activeRide) return;
    void openInMaps(activeRide.dropoff.lat, activeRide.dropoff.lon, {
      lat: activeRide.pickup.lat,
      lon: activeRide.pickup.lon,
    });
  }, [activeRide]);

  const handleStartRide = useCallback(async () => {
    if (!activeRide) return;
    const ride = await startRide(activeRide.id);
    if (ride) {
      refreshRides(principal ?? '');
    }
  }, [activeRide, startRide, principal, refreshRides]);

  const handleCompleteRide = useCallback(async () => {
    if (!activeRide) return;

    const dir = await getDirections(
      { lat: activeRide.pickup.lat, lon: activeRide.pickup.lon },
      { lat: activeRide.dropoff.lat, lon: activeRide.dropoff.lon }
    );

    const distanceKm = dir?.distanceKm ?? (activeRide.estimatedFare.distanceFare / 2.5) * 1.60934;
    const durationSec =
      dir?.durationSec ?? Math.round((activeRide.estimatedFare.timeFare / 0.3) * 60);

    const ride = await completeRide(activeRide.id, distanceKm, durationSec);
    if (ride) {
      navigation.replace('Receipt', { rideId: ride.id });
    }
  }, [activeRide, completeRide, navigation]);

  // Proximity-based prompts: when within 50m, show Alert; driver taps to confirm
  useEffect(() => {
    if (!activeRide || isStartingRide || isCompletingRide) return;

    const target = activeRide.state === 'driverEnRoute' ? activeRide.pickup : activeRide.dropoff;
    const isPickup = activeRide.state === 'driverEnRoute';

    const checkProximity = async () => {
      const result = await getCurrentPosition();
      if (!result.ok) return;

      const dist = haversineDistance(result.coords, target);
      if (dist >= ARRIVAL_THRESHOLD_METERS) return;

      const now = Date.now();
      if (now - lastPromptTimeRef.current < PROMPT_COOLDOWN_MS) return;
      lastPromptTimeRef.current = now;

      if (isPickup) {
        Alert.alert("You've arrived at pickup", 'Start ride when passenger is in the car.', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Start ride',
            onPress: () => handleStartRide(),
          },
        ]);
      } else {
        Alert.alert("You've arrived at dropoff", 'Complete the ride when passenger has exited.', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete ride',
            onPress: () => handleCompleteRide(),
          },
        ]);
      }
    };

    const interval = setInterval(checkProximity, PROXIMITY_CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [activeRide, isStartingRide, isCompletingRide, handleStartRide, handleCompleteRide]);

  if (!activeRide) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>No active ride</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isEnRouteToPickup = activeRide.state === 'driverEnRoute';
  const isEnRouteToDropoff = activeRide.state === 'inProgress';

  const status = isEnRouteToPickup ? 'Heading to pickup' : 'Ride in progress';

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.status}>{status}</Text>
        <View style={styles.section}>
          <Text style={styles.label}>Pickup</Text>
          <Text style={styles.value}>
            {activeRide.pickup.address ||
              `${activeRide.pickup.lat.toFixed(4)}, ${activeRide.pickup.lon.toFixed(4)}`}
          </Text>
        </View>
        <View style={styles.section}>
          <Text style={styles.label}>Dropoff</Text>
          <Text style={styles.value}>
            {activeRide.dropoff.address ||
              `${activeRide.dropoff.lat.toFixed(4)}, ${activeRide.dropoff.lon.toFixed(4)}`}
          </Text>
        </View>
        <Text style={styles.fare}>Estimated: ${activeRide.estimatedFare.total.toFixed(2)}</Text>

        <View style={styles.buttonRow}>
          {isEnRouteToPickup && (
            <>
              <TouchableOpacity
                style={styles.navButton}
                onPress={handleNavigateToPickup}
                accessibilityLabel="Navigate to pickup"
              >
                <Text style={styles.navButtonText}>Navigate to pickup</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, isStartingRide && styles.buttonDisabled]}
                onPress={handleStartRide}
                disabled={isStartingRide}
                accessibilityLabel="Start ride"
              >
                {isStartingRide ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Start ride</Text>
                )}
              </TouchableOpacity>
            </>
          )}
          {isEnRouteToDropoff && (
            <>
              <TouchableOpacity
                style={styles.navButton}
                onPress={handleNavigateToDropoff}
                accessibilityLabel="Navigate to dropoff"
              >
                <Text style={styles.navButtonText}>Navigate to dropoff</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, isCompletingRide && styles.buttonDisabled]}
                onPress={handleCompleteRide}
                disabled={isCompletingRide}
                accessibilityLabel="Complete ride"
              >
                {isCompletingRide ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Complete ride</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    padding: 16,
  },
  empty: {
    fontSize: 16,
    color: '#616161',
    textAlign: 'center',
    marginTop: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  status: {
    fontSize: 20,
    fontWeight: '700',
    color: DRIVER_GREEN,
    marginBottom: 16,
  },
  section: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 2,
  },
  value: {
    fontSize: 14,
    color: TEXT_PRIMARY,
  },
  fare: {
    fontSize: 16,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    marginTop: 8,
    marginBottom: 16,
  },
  buttonRow: {
    gap: 12,
  },
  navButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
  },
  navButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: DRIVER_GREEN,
  },
  primaryButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: DRIVER_GREEN,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  errorText: {
    fontSize: 14,
    color: '#C62828',
    marginTop: 12,
  },
  backButton: {
    marginTop: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
    color: DRIVER_GREEN,
  },
});
