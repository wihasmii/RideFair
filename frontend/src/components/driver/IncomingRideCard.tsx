/**
 * Incoming ride card — shown when driver has a ride in #matched.
 * Accept → navigate to active ride. Decline → cancel ride.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';

import type { Ride } from '../../types';
import { DRIVER_GREEN, TEXT_PRIMARY } from '../../theme/colors';

function formatLocation(loc: { lat: number; lon: number; address?: string }): string {
  if (loc.address?.trim()) {
    return loc.address;
  }
  return `${loc.lat.toFixed(4)}, ${loc.lon.toFixed(4)}`;
}

export interface IncomingRideCardProps {
  ride: Ride;
  onAccept: () => void;
  onDecline: () => void;
  isAccepting?: boolean;
  isDeclining?: boolean;
}

export function IncomingRideCard({
  ride,
  onAccept,
  onDecline,
  isAccepting = false,
  isDeclining = false,
}: IncomingRideCardProps): React.JSX.Element {
  const totalDisplay = ride.estimatedFare.total.toFixed(2);
  const driverEarnings = ride.estimatedFare.driverEarnings.toFixed(2);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>New ride request</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Pickup</Text>
        <Text style={styles.value}>{formatLocation(ride.pickup)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Dropoff</Text>
        <Text style={styles.value}>{formatLocation(ride.dropoff)}</Text>
      </View>

      <View style={styles.fareRow}>
        <Text style={styles.fareLabel}>Estimated fare</Text>
        <Text style={styles.fareTotal}>${totalDisplay}</Text>
      </View>
      <Text style={styles.earnings}>Your earnings: ${driverEarnings}</Text>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.declineButton]}
          onPress={onDecline}
          disabled={isAccepting || isDeclining}
        >
          {isDeclining ? (
            <ActivityIndicator size="small" color="#616161" />
          ) : (
            <Text style={styles.declineText}>Decline</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.acceptButton]}
          onPress={onAccept}
          disabled={isAccepting || isDeclining}
        >
          {isAccepting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.acceptText}>Accept</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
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
  fareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 4,
  },
  fareLabel: {
    fontSize: 14,
    color: '#616161',
  },
  fareTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  earnings: {
    fontSize: 12,
    color: DRIVER_GREEN,
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  declineButton: {
    backgroundColor: '#EEEEEE',
  },
  acceptButton: {
    backgroundColor: DRIVER_GREEN,
  },
  declineText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#616161',
  },
  acceptText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
