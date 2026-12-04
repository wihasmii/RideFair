/**
 * Account profile for the signed-in rider or driver.
 * Driver mode also shows the driving record when one exists.
 */

import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { useAppModeStore } from '../../store/useAppModeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useDriverStore } from '../../store/useDriverStore';
import type { BackgroundCheckStatus, UserRole } from '../../types';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

function roleLabel(role: UserRole): string {
  if (role === 'both') return 'Rider and driver';
  if (role === 'driver') return 'Driver';
  return 'Rider';
}

function approvalLabel(status: BackgroundCheckStatus, isApproved: boolean): string {
  if (isApproved || status === 'approved') return 'Approved to drive';
  if (status === 'rejected') return 'Not approved to drive';
  return 'Background check in progress';
}

function memberSince(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return '—';
  return new Date(createdAt).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function ProfileRow({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export function ProfileScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const mode = useAppModeStore(s => s.mode);
  const accent = mode === 'driver' ? DRIVER_GREEN : RIDER_BLUE;
  const user = useAuthStore(s => s.user);
  const refreshUser = useAuthStore(s => s.refreshUser);
  const logout = useAuthStore(s => s.logout);
  const driverProfile = useDriverStore(s => s.driverProfile);
  const fetchDriverProfile = useDriverStore(s => s.fetchDriverProfile);
  const driverLoading = useDriverStore(s => s.isLoading);

  useFocusEffect(
    useCallback(() => {
      void refreshUser();
      if (mode === 'driver') {
        void fetchDriverProfile();
      }
    }, [fetchDriverProfile, mode, refreshUser])
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Back"
        >
          <Text style={[styles.backText, { color: accent }]}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.headerSpacer} />
      </View>

      {!user ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Profile details are not available yet.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.role}>{roleLabel(user.role)}</Text>

          <View style={styles.card}>
            <ProfileRow label="Email" value={user.email} />
            <ProfileRow label="Phone" value={user.phone.trim() || 'Not added'} />
            <ProfileRow label="Member since" value={memberSince(user.createdAt)} />
          </View>

          {mode === 'driver' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Driving</Text>
              {driverLoading && !driverProfile ? (
                <ActivityIndicator color={accent} />
              ) : !driverProfile ? (
                <Text style={styles.emptyText}>You have not set up driving yet.</Text>
              ) : (
                <View style={styles.card}>
                  <ProfileRow
                    label="Status"
                    value={approvalLabel(
                      driverProfile.backgroundCheckStatus,
                      driverProfile.isApproved
                    )}
                  />
                  <ProfileRow
                    label="Vehicle"
                    value={`${driverProfile.vehicle.year} ${driverProfile.vehicle.color} ${driverProfile.vehicle.make} ${driverProfile.vehicle.model}`}
                  />
                  <ProfileRow label="License plate" value={driverProfile.vehicle.licensePlate} />
                  <ProfileRow label="Rides" value={String(driverProfile.totalRides)} />
                  <ProfileRow label="Rating" value={driverProfile.rating.toFixed(1)} />
                  <ProfileRow
                    label="Acceptance"
                    value={`${Math.round(driverProfile.acceptanceRate)}%`}
                  />
                </View>
              )}
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.signOutButton}
            onPress={() => {
              void logout();
            }}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </ScrollView>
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
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  role: {
    fontSize: 14,
    color: '#616161',
    marginTop: 4,
    marginBottom: 16,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  row: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  label: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 2,
  },
  value: {
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
    color: '#616161',
    textAlign: 'center',
  },
  signOutButton: {
    marginTop: 28,
    alignItems: 'center',
    paddingVertical: 14,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#C62828',
  },
});
