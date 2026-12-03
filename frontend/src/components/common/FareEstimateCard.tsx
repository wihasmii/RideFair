/**
 * Fare estimate card with Request Ride button.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { FareBreakdown } from '../../types';
import { RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

export interface FareEstimateCardProps {
  fare: FareBreakdown;
  onRequestRide: () => void;
  isLoading?: boolean;
}

export function FareEstimateCard({
  fare,
  onRequestRide,
  isLoading = false,
}: FareEstimateCardProps): React.JSX.Element {
  const totalDisplay = fare.total.toFixed(2);

  return (
    <View style={styles.card}>
      <View style={styles.fareRow}>
        <Text style={styles.fareLabel}>Estimated fare</Text>
        <Text style={styles.fareTotal}>${totalDisplay}</Text>
      </View>
      <View style={styles.breakdown}>
        <Text style={styles.breakdownText}>
          Base ${fare.baseFare.toFixed(2)} + ${fare.distanceFare.toFixed(2)} distance + $
          {fare.timeFare.toFixed(2)} time
        </Text>
        <Text style={styles.breakdownSubtext}>
          Includes tax, insurance, platform fee
        </Text>
      </View>
      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={onRequestRide}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>{isLoading ? 'Loading...' : 'Request Ride'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  fareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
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
  breakdown: {
    marginBottom: 16,
  },
  breakdownText: {
    fontSize: 12,
    color: '#757575',
  },
  breakdownSubtext: {
    fontSize: 11,
    color: '#9E9E9E',
    marginTop: 2,
  },
  button: {
    backgroundColor: RIDER_BLUE,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
