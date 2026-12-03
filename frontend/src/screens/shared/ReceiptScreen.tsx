/**
 * Transparent ride receipt — shown to both rider and driver after completion.
 */

import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { FareBreakdownCard } from '../../components/common/FareBreakdownCard';
import { getPaymentByRideId, getRide } from '../../services/icp';
import { useAppModeStore } from '../../store/useAppModeStore';
import { useDriverRidesStore } from '../../store/useDriverRidesStore';
import { useRideStore } from '../../store/useRideStore';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';
import type { PaymentRecord, Ride } from '../../types';
import {
  formatLocationLabel,
  formatReceiptDate,
  formatReceiptShareText,
  getReceiptFare,
} from '../../utils/receiptText';

type ReceiptStackParams = {
  Receipt: { rideId: string };
};

type Props = NativeStackScreenProps<ReceiptStackParams, 'Receipt'>;

export function ReceiptScreen({ route, navigation }: Props): React.JSX.Element {
  const { rideId } = route.params;
  const mode = useAppModeStore(s => s.mode);
  const accent = mode === 'driver' ? DRIVER_GREEN : RIDER_BLUE;

  const [ride, setRide] = useState<Ride | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [proofExpanded, setProofExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const loadReceipt = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rideData, paymentData] = await Promise.all([
        getRide(rideId),
        getPaymentByRideId(rideId),
      ]);
      if (!rideData) {
        setError('Ride not found');
        return;
      }
      setRide(rideData);
      setPayment(paymentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load receipt');
    } finally {
      setLoading(false);
    }
  }, [rideId]);

  useEffect(() => {
    loadReceipt();
  }, [loadReceipt]);

  useEffect(() => {
    if (!shareMessage) return;
    const timer = setTimeout(() => setShareMessage(null), 2500);
    return () => clearTimeout(timer);
  }, [shareMessage]);

  const handleDone = (): void => {
    useRideStore.getState().clearActiveRide();
    useRideStore.getState().setDropoff(null);
    useRideStore.getState().setEstimatedFare(null);
    useDriverRidesStore.getState().reset();
    navigation.popToTop();
  };

  const handleCopyProof = useCallback(async (proof: string) => {
    await Clipboard.setStringAsync(proof);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  const handleShare = useCallback(async () => {
    if (!ride) return;
    const message = formatReceiptShareText(ride, payment);

    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.share) {
          await navigator.share({ title: 'RideFair ride receipt', text: message });
          return;
        }
        await Clipboard.setStringAsync(message);
        setShareMessage('Receipt copied to clipboard');
        return;
      }

      await Share.share({ message, title: 'RideFair ride receipt' });
    } catch (err) {
      if (err instanceof Error && err.message.includes('User did not share')) {
        return;
      }
      setShareMessage('Could not share receipt');
    }
  }, [ride, payment]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={accent} />
        <Text style={styles.loadingText}>Loading receipt...</Text>
      </SafeAreaView>
    );
  }

  if (error || !ride) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>{error ?? 'Receipt unavailable'}</Text>
        <TouchableOpacity
          style={[styles.doneButton, { backgroundColor: accent }]}
          onPress={handleDone}
        >
          <Text style={styles.doneButtonText}>Back to home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const fare = getReceiptFare(ride, payment);
  const isVerified = payment?.status === 'captured' && payment.blockchainProof !== undefined;
  const paymentFailed = payment?.status === 'failed';
  const proof = payment?.blockchainProof;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.title, { color: accent }]}>Ride receipt</Text>

        <View style={styles.routeCard}>
          <Text style={styles.routeLabel}>From</Text>
          <Text style={styles.routeValue}>{formatLocationLabel(ride.pickup)}</Text>
          <Text style={[styles.routeLabel, styles.routeLabelSpaced]}>To</Text>
          <Text style={styles.routeValue}>{formatLocationLabel(ride.dropoff)}</Text>
          <Text style={styles.completedAt}>Completed {formatReceiptDate(ride.completedAt)}</Text>
        </View>

        {paymentFailed && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningTitle}>Payment could not be completed</Text>
            <Text style={styles.warningText}>
              Your ride is recorded, but we could not charge the payment method on file. Our support
              team will follow up if needed.
            </Text>
          </View>
        )}

        <FareBreakdownCard
          fare={fare}
          mode={mode}
          distanceKm={ride.distance}
          durationSec={ride.duration}
        />

        <View style={styles.metaCard}>
          <Text style={styles.metaLabel}>Ride ID</Text>
          <Text style={styles.metaValue}>{ride.id}</Text>

          {isVerified && proof && (
            <>
              <Text style={[styles.metaLabel, styles.metaLabelSpaced]}>Receipt verified</Text>
              <TouchableOpacity
                onPress={() => setProofExpanded(prev => !prev)}
                accessibilityLabel="Toggle verification code"
              >
                <Text
                  style={styles.proofValue}
                  numberOfLines={proofExpanded ? undefined : 1}
                  ellipsizeMode="middle"
                >
                  {proof}
                </Text>
                <Text style={styles.proofHint}>
                  {proofExpanded ? 'Tap to collapse' : 'Tap to show full code'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryButton, { borderColor: accent }]}
                onPress={() => handleCopyProof(proof)}
                accessibilityLabel="Copy verification code"
              >
                <Text style={[styles.secondaryButtonText, { color: accent }]}>
                  {copied ? 'Copied!' : 'Copy verification code'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {payment?.status === 'captured' && <Text style={styles.statusOk}>Payment complete</Text>}
        </View>

        {shareMessage && (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{shareMessage}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.shareButton, { borderColor: accent }]}
          onPress={handleShare}
          accessibilityLabel="Share receipt"
        >
          <Text style={[styles.shareButtonText, { color: accent }]}>Share receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.doneButton, { backgroundColor: accent }]}
          onPress={handleDone}
        >
          <Text style={styles.doneButtonText}>Done</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  centered: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 16,
  },
  routeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  routeLabel: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 2,
  },
  routeLabelSpaced: {
    marginTop: 10,
  },
  routeValue: {
    fontSize: 14,
    color: TEXT_PRIMARY,
  },
  completedAt: {
    fontSize: 12,
    color: '#757575',
    marginTop: 12,
  },
  warningBanner: {
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E65100',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 13,
    color: '#BF360C',
    lineHeight: 18,
  },
  metaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    marginBottom: 12,
  },
  metaLabel: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 4,
  },
  metaLabelSpaced: {
    marginTop: 12,
  },
  metaValue: {
    fontSize: 13,
    color: TEXT_PRIMARY,
    fontFamily: 'monospace',
  },
  proofValue: {
    fontSize: 12,
    color: '#616161',
    fontFamily: 'monospace',
  },
  proofHint: {
    fontSize: 11,
    color: '#9E9E9E',
    marginTop: 4,
    marginBottom: 8,
  },
  secondaryButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  statusOk: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '600',
    marginTop: 12,
  },
  toast: {
    backgroundColor: '#323232',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    alignSelf: 'center',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
  },
  shareButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#616161',
  },
  errorText: {
    fontSize: 14,
    color: '#C62828',
    textAlign: 'center',
    marginBottom: 16,
  },
  doneButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
