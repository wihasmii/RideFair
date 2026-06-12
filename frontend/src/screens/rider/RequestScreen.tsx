/**
 * Ride confirmation screen.
 * Shows pickup, dropoff, fare estimate, and Confirm button.
 */

import React, { useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useRideStore } from '../../store/useRideStore';
import { RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';
import type { RiderStackParamList } from '../../navigation/RiderStack';

type Props = NativeStackScreenProps<RiderStackParamList, 'Request'>;

export function RequestScreen({ navigation }: Props): React.JSX.Element {
  const pickup = useRideStore(s => s.pickup);
  const dropoff = useRideStore(s => s.dropoff);
  const estimatedFare = useRideStore(s => s.estimatedFare);
  const isRequesting = useRideStore(s => s.isRequesting);
  const requestPhase = useRideStore(s => s.requestPhase);
  const error = useRideStore(s => s.error);
  const requestRide = useRideStore(s => s.requestRide);

  const loadingLabel =
    requestPhase === 'payment'
      ? 'Confirming payment...'
      : requestPhase === 'creating'
        ? 'Creating ride...'
        : 'Getting route...';

  const handleConfirm = useCallback(async () => {
    const ride = await requestRide();
    if (ride) {
      navigation.navigate('Waiting', { rideId: ride.id });
    }
  }, [requestRide, navigation]);

  const handleBack = (): void => {
    navigation.goBack();
  };

  if (!pickup || !dropoff || !estimatedFare) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Missing ride details. Go back.</Text>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Confirm ride</Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        <View style={styles.addressBlock}>
          <View style={styles.addressRow}>
            <View style={[styles.dot, styles.dotPickup]} />
            <View>
              <Text style={styles.addressLabel}>Pickup</Text>
              <Text style={styles.addressText}>{pickup.address}</Text>
            </View>
          </View>
          <View style={styles.addressRow}>
            <View style={[styles.dot, styles.dotDropoff]} />
            <View>
              <Text style={styles.addressLabel}>Dropoff</Text>
              <Text style={styles.addressText}>{dropoff.address}</Text>
            </View>
          </View>
        </View>

        <View style={styles.fareBlock}>
          <Text style={styles.fareLabel}>Estimated fare</Text>
          <Text style={styles.fareTotal}>${estimatedFare.total.toFixed(2)}</Text>
        </View>

        {error && (
          <View style={styles.errorBar}>
            <Text style={styles.errorBarText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.confirmButton, isRequesting && styles.confirmButtonDisabled]}
          onPress={handleConfirm}
          disabled={isRequesting}
        >
          {isRequesting ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.confirmButtonText}>{loadingLabel}</Text>
            </>
          ) : (
            <Text style={styles.confirmButtonText}>Confirm</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    paddingVertical: 8,
    paddingRight: 16,
  },
  backButtonText: {
    fontSize: 16,
    color: RIDER_BLUE,
    fontWeight: '600',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 32,
  },
  addressBlock: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
    marginTop: 6,
  },
  dotPickup: {
    backgroundColor: RIDER_BLUE,
  },
  dotDropoff: {
    backgroundColor: '#4CAF50',
  },
  addressLabel: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 2,
  },
  addressText: {
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  fareBlock: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fareLabel: {
    fontSize: 14,
    color: '#616161',
  },
  fareTotal: {
    fontSize: 22,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  confirmButton: {
    backgroundColor: RIDER_BLUE,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  errorText: {
    fontSize: 16,
    color: '#C62828',
    textAlign: 'center',
    margin: 24,
  },
  errorBar: {
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorBarText: {
    fontSize: 14,
    color: '#C62828',
  },
});
