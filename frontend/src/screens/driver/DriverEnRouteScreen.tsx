/**
 * Driver active ride screen — shown when ride is #driverEnRoute or #inProgress.
 * Placeholder for Phase 2: navigation to pickup, then to dropoff.
 */

import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { useAuthStore } from '../../store/useAuthStore';
import { useDriverRidesStore } from '../../store/useDriverRidesStore';
import { DRIVER_GREEN, TEXT_PRIMARY } from '../../theme/colors';

export function DriverEnRouteScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const principal = useAuthStore(s => s.principal);
  const activeRide = useDriverRidesStore(s => s.activeRide);
  const refreshRides = useDriverRidesStore(s => s.refreshRides);

  // Keep active ride fresh (in case of state changes)
  useEffect(() => {
    if (!principal) return;
    const id = setInterval(() => refreshRides(principal), 3000);
    return () => clearInterval(id);
  }, [principal, refreshRides]);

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

  const status =
    activeRide.state === 'driverEnRoute'
      ? 'Heading to pickup'
      : activeRide.state === 'inProgress'
        ? 'Ride in progress'
        : activeRide.state;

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
        <Text style={styles.hint}>Navigation and ride completion coming in Phase 2.</Text>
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
  },
  hint: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 16,
    fontStyle: 'italic',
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
