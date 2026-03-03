/**
 * Waiting screen — shown after passenger confirms ride request.
 * Polls ride state every 2–3 seconds. Handles requested, matched,
 * noDriversAvailable, and cancelled states.
 */

import React, { useCallback, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useRideStore } from '../../store/useRideStore';
import { RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';
import type { RiderStackParamList } from '../../navigation/RiderStack';

const POLL_INTERVAL_MS = 2500;

type Props = NativeStackScreenProps<RiderStackParamList, 'Waiting'>;

export function WaitingScreen({ route, navigation }: Props): React.JSX.Element {
  const { rideId } = route.params;
  const activeRide = useRideStore(s => s.activeRide);
  const refreshRide = useRideStore(s => s.refreshRide);
  const cancelRide = useRideStore(s => s.cancelRide);
  const clearActiveRide = useRideStore(s => s.clearActiveRide);

  const ride = activeRide?.id === rideId ? activeRide : null;

  const goBack = useCallback(() => {
    clearActiveRide();
    navigation.goBack();
  }, [clearActiveRide, navigation]);

  // Poll ride state
  useEffect(() => {
    const poll = () => {
      refreshRide(rideId);
    };

    poll(); // Initial fetch
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [rideId, refreshRide]);

  const handleCancel = useCallback(async () => {
    const updated = await cancelRide(rideId, 'Passenger cancelled');
    if (updated) {
      goBack();
    }
  }, [cancelRide, rideId, goBack]);

  const handleRetry = useCallback(() => {
    goBack();
  }, [goBack]);

  // No ride data yet — show loading
  if (!ride) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={RIDER_BLUE} />
        <Text style={styles.loadingText}>Loading ride...</Text>
      </View>
    );
  }

  // State-based UI
  switch (ride.state) {
    case 'requested':
      return (
        <View style={styles.container}>
          <ActivityIndicator size="large" color={RIDER_BLUE} />
          <Text style={styles.title}>Finding a driver...</Text>
          <Text style={styles.subtitle}>We're looking for a driver near you.</Text>
          <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      );

    case 'matched':
      return (
        <View style={styles.container}>
          <Text style={[styles.title, styles.titleSuccess]}>Driver matched!</Text>
          <Text style={styles.subtitle}>
            Your driver is on the way. You'll see live tracking soon.
          </Text>
          <Text style={styles.fareText}>
            Estimated fare: ${ride.estimatedFare.total.toFixed(2)}
          </Text>
        </View>
      );

    case 'noDriversAvailable':
      return (
        <View style={styles.container}>
          <Text style={styles.title}>No drivers available</Text>
          <Text style={styles.subtitle}>
            There aren't any drivers nearby right now. Try again in a few minutes.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={handleRetry}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={goBack}>
            <Text style={styles.cancelButtonText}>Back to home</Text>
          </TouchableOpacity>
        </View>
      );

    case 'cancelled':
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Ride cancelled</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={goBack}>
            <Text style={styles.primaryButtonText}>Back to home</Text>
          </TouchableOpacity>
        </View>
      );

    case 'driverEnRoute':
    case 'inProgress':
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Ride in progress</Text>
          <Text style={styles.subtitle}>
            {ride.state === 'driverEnRoute'
              ? 'Your driver is on the way.'
              : 'Your ride has started.'}
          </Text>
        </View>
      );

    case 'completed':
      return (
        <View style={styles.container}>
          <Text style={[styles.title, styles.titleSuccess]}>Ride completed</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={goBack}>
            <Text style={styles.primaryButtonText}>Back to home</Text>
          </TouchableOpacity>
        </View>
      );

    default:
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Ride {ride.state}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={goBack}>
            <Text style={styles.primaryButtonText}>Back to home</Text>
          </TouchableOpacity>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    fontSize: 14,
    color: '#616161',
    marginTop: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 8,
    textAlign: 'center',
  },
  titleSuccess: {
    color: '#2E7D32',
  },
  subtitle: {
    fontSize: 14,
    color: '#616161',
    textAlign: 'center',
    marginBottom: 24,
  },
  fareText: {
    fontSize: 16,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  primaryButton: {
    backgroundColor: RIDER_BLUE,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginBottom: 12,
    minWidth: 200,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    marginTop: 8,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: RIDER_BLUE,
  },
});
