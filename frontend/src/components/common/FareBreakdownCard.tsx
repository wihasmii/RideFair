/**
 * Itemized fare breakdown for receipts — shared by rider and driver views.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppMode, FareBreakdown } from '../../types';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

export interface FareBreakdownCardProps {
  fare: FareBreakdown;
  mode: AppMode;
  /** Distance in km and duration in seconds when available */
  distanceKm?: number;
  durationSec?: number;
}

function formatMiles(km: number): string {
  return (km * 0.621371).toFixed(1);
}

function formatMinutes(sec: number): string {
  return Math.round(sec / 60).toString();
}

export function FareBreakdownCard({
  fare,
  mode,
  distanceKm,
  durationSec,
}: FareBreakdownCardProps): React.JSX.Element {
  const accent = mode === 'driver' ? DRIVER_GREEN : RIDER_BLUE;
  const subtotal = fare.baseFare + fare.distanceFare + fare.timeFare;
  const driverPct = fare.total > 0 ? Math.round((fare.driverEarnings / fare.total) * 100) : 0;

  return (
    <View style={styles.card}>
      {distanceKm !== undefined && durationSec !== undefined && (
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>
            {formatMiles(distanceKm)} mi · {formatMinutes(durationSec)} min
          </Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Fare breakdown</Text>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>Base fare</Text>
        <Text style={styles.lineValue}>${fare.baseFare.toFixed(2)}</Text>
      </View>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>Distance</Text>
        <Text style={styles.lineValue}>${fare.distanceFare.toFixed(2)}</Text>
      </View>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>Time</Text>
        <Text style={styles.lineValue}>${fare.timeFare.toFixed(2)}</Text>
      </View>
      <View style={[styles.lineRow, styles.subtotalRow]}>
        <Text style={styles.lineLabel}>Subtotal</Text>
        <Text style={styles.lineValue}>${subtotal.toFixed(2)}</Text>
      </View>

      <Text style={[styles.sectionTitle, styles.deductionsTitle]}>Deductions</Text>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>Sales tax (8%)</Text>
        <Text style={styles.deductionValue}>-${fare.tax.toFixed(2)}</Text>
      </View>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>Insurance</Text>
        <Text style={styles.deductionValue}>-${fare.insurance.toFixed(2)}</Text>
      </View>
      <View style={styles.lineRow}>
        <Text style={styles.lineLabel}>RideFair fee (10%)</Text>
        <Text style={styles.deductionValue}>-${fare.platformFee.toFixed(2)}</Text>
      </View>

      <View style={styles.divider} />

      {mode === 'driver' ? (
        <>
          <View style={styles.highlightRow}>
            <Text style={[styles.highlightLabel, { color: accent }]}>You earned</Text>
            <Text style={[styles.highlightValue, { color: accent }]}>
              ${fare.driverEarnings.toFixed(2)}
            </Text>
          </View>
          <Text style={styles.pctNote}>({driverPct}% of passenger fare)</Text>
          <View style={styles.industryCallout}>
            <Text style={styles.industryCalloutText}>
              On other platforms, drivers typically receive 35–60% of the fare.
            </Text>
          </View>
          <View style={styles.lineRow}>
            <Text style={styles.lineLabel}>Passenger paid</Text>
            <Text style={styles.lineValue}>${fare.total.toFixed(2)}</Text>
          </View>
        </>
      ) : (
        <>
          <View style={styles.highlightRow}>
            <Text style={[styles.highlightLabel, { color: accent }]}>You paid</Text>
            <Text style={[styles.highlightValue, { color: accent }]}>${fare.total.toFixed(2)}</Text>
          </View>
          <View style={styles.lineRow}>
            <Text style={styles.lineLabel}>Driver earned</Text>
            <Text style={styles.lineValue}>${fare.driverEarnings.toFixed(2)}</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  metaRow: {
    marginBottom: 12,
  },
  metaText: {
    fontSize: 13,
    color: '#757575',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  deductionsTitle: {
    marginTop: 12,
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  subtotalRow: {
    marginTop: 4,
    marginBottom: 4,
  },
  lineLabel: {
    fontSize: 14,
    color: '#616161',
  },
  lineValue: {
    fontSize: 14,
    color: TEXT_PRIMARY,
    fontWeight: '500',
  },
  deductionValue: {
    fontSize: 14,
    color: '#C62828',
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 12,
  },
  highlightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  highlightLabel: {
    fontSize: 18,
    fontWeight: '700',
  },
  highlightValue: {
    fontSize: 22,
    fontWeight: '700',
  },
  pctNote: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 8,
  },
  industryCallout: {
    backgroundColor: '#F1F8E9',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  industryCalloutText: {
    fontSize: 12,
    color: '#33691E',
    lineHeight: 17,
  },
});
