/**
 * Past completed rides — tap a row to open the transparent receipt.
 */

import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import {
  fetchCompletedRideHistory,
  formatRouteLabel,
  getRideFareTotal,
  paymentStatusLabel,
  type RideHistoryItem,
} from '../../services/rideHistory';
import { useAppModeStore } from '../../store/useAppModeStore';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

type HistoryNav = NativeStackNavigationProp<{
  RideHistory: undefined;
  Receipt: { rideId: string };
}>;

function formatCompletedDate(ms: number | undefined): string {
  if (ms === undefined) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface RideHistoryRowProps {
  item: RideHistoryItem;
  accent: string;
  onPress: (rideId: string) => void;
}

function RideHistoryRow({ item, accent, onPress }: RideHistoryRowProps): React.JSX.Element {
  const { ride, paymentStatus } = item;
  const fareTotal = getRideFareTotal(ride);
  const statusLabel = paymentStatusLabel(paymentStatus);
  const isFailed = paymentStatus === 'failed';

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress(ride.id)}
      accessibilityLabel={`Ride on ${formatRouteLabel(ride)}, ${statusLabel}`}
    >
      <View style={styles.rowMain}>
        <Text style={styles.rowDate}>{formatCompletedDate(ride.completedAt)}</Text>
        <Text style={styles.rowRoute} numberOfLines={2}>
          {formatRouteLabel(ride)}
        </Text>
      </View>
      <View style={styles.rowMeta}>
        <Text style={[styles.rowFare, { color: accent }]}>${fareTotal.toFixed(2)}</Text>
        <View style={[styles.badge, isFailed ? styles.badgeWarning : styles.badgeOk]}>
          <Text style={[styles.badgeText, isFailed ? styles.badgeTextWarning : styles.badgeTextOk]}>
            {statusLabel}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function RideHistoryScreen(): React.JSX.Element {
  const navigation = useNavigation<HistoryNav>();
  const mode = useAppModeStore(s => s.mode);
  const accent = mode === 'driver' ? DRIVER_GREEN : RIDER_BLUE;
  const title = mode === 'driver' ? 'Ride history' : 'Past rides';

  const [items, setItems] = useState<RideHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const history = await fetchCompletedRideHistory();
      setItems(history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ride history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const handleOpenReceipt = useCallback(
    (rideId: string) => {
      navigation.navigate('Receipt', { rideId });
    },
    [navigation]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={[styles.backText, { color: accent }]}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadHistory()} style={styles.retryButton}>
            <Text style={[styles.retryText, { color: accent }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.ride.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(true)}
              tintColor={accent}
            />
          }
          contentContainerStyle={items.length === 0 ? styles.emptyList : styles.list}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No completed rides yet</Text>
              <Text style={styles.emptySubtitle}>
                {mode === 'driver'
                  ? 'Complete a trip to see your earnings history here.'
                  : 'Your receipts will appear here after you finish a ride.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <RideHistoryRow item={item} accent={accent} onPress={handleOpenReceipt} />
          )}
        />
      )}
    </SafeAreaView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    paddingVertical: 4,
    paddingRight: 12,
    minWidth: 56,
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  headerSpacer: {
    minWidth: 56,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  row: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  rowMain: {
    flex: 1,
    marginRight: 12,
  },
  rowDate: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 4,
  },
  rowRoute: {
    fontSize: 14,
    color: TEXT_PRIMARY,
    lineHeight: 20,
  },
  rowMeta: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  rowFare: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  badge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeOk: {
    backgroundColor: '#E8F5E9',
  },
  badgeWarning: {
    backgroundColor: '#FFF3E0',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeTextOk: {
    color: '#2E7D32',
  },
  badgeTextWarning: {
    color: '#E65100',
  },
  emptyState: {
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#616161',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorText: {
    fontSize: 14,
    color: '#C62828',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  retryText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
