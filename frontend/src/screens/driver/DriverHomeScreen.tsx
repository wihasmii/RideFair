/**
 * Driver home: Go Online toggle, map, and approval states.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { IncomingRideCard } from '../../components/driver/IncomingRideCard';
import { DemoLocationBar } from '../../components/common/DemoLocationBar';
import { Map } from '../../components/common/Map';
import { ModeToggle } from '../../components/common/ModeToggle';
import * as gpsAggregator from '../../services/gpsAggregator';
import {
  getCurrentPosition,
  getLastKnownPosition,
  requestPermissions,
  type Coordinates,
  type GetLocationResult,
} from '../../services/location';
import { getDemoLocation } from '../../services/demoLocation';
import { useAuthStore } from '../../store/useAuthStore';
import { useDriverRidesStore } from '../../store/useDriverRidesStore';
import { useDriverStore } from '../../store/useDriverStore';
import { useDriverActiveRideNav } from '../../navigation/DriverStack';
import type { DriverStackParamList } from '../../navigation/DriverStack';
import { DRIVER_GREEN, TEXT_PRIMARY } from '../../theme/colors';

const DEFAULT_CENTER: Coordinates = { lat: 38.9072, lon: -77.0369 };

type DriverNav = NativeStackNavigationProp<DriverStackParamList, 'DriverHome'>;

export function DriverHomeScreen(): React.JSX.Element {
  const navigation = useNavigation<DriverNav>();
  const [initialLocation] = useState(getLastKnownPosition);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(initialLocation);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(initialLocation === null);

  const principal = useAuthStore(s => s.principal);
  const refreshUser = useAuthStore(s => s.refreshUser);
  const driverProfile = useDriverStore(s => s.driverProfile);
  const isLoading = useDriverStore(s => s.isLoading);
  const error = useDriverStore(s => s.error);
  const fetchDriverProfile = useDriverStore(s => s.fetchDriverProfile);
  const applyToDrive = useDriverStore(s => s.applyToDrive);
  const setOnlineStatus = useDriverStore(s => s.setOnlineStatus);

  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [vehicle, setVehicle] = useState({
    make: '',
    model: '',
    year: '',
    color: '',
    licensePlate: '',
  });

  const fetchLocation = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingLocation(true);
    setLocationError(null);

    const granted = await requestPermissions();
    if (!granted && !getDemoLocation()) {
      setLocationError('Location permission denied. Pick a demo location instead.');
      setIsLoadingLocation(false);
      return;
    }

    const result: GetLocationResult = await getCurrentPosition();
    if (result.ok) {
      setUserLocation(result.coords);
    } else {
      const msg =
        result.error === 'permission_denied'
          ? 'Location permission denied'
          : result.error === 'timeout'
            ? 'Location request timed out'
            : 'Unable to get location';
      setLocationError(msg);
    }
    setIsLoadingLocation(false);
  }, []);

  useEffect(() => {
    fetchLocation(initialLocation !== null);
  }, [fetchLocation, initialLocation]);

  useEffect(() => {
    fetchDriverProfile();
  }, [fetchDriverProfile]);

  // When driver is online, send GPS pings to aggregator for ride matching
  useEffect(() => {
    if (driverProfile?.isOnline && principal) {
      gpsAggregator.start(principal);
    } else {
      gpsAggregator.stop();
    }
    return () => gpsAggregator.stop();
  }, [driverProfile?.isOnline, principal]);

  // D2: Poll for incoming rides when online
  const incomingRide = useDriverRidesStore(s => s.incomingRide);
  const acceptRide = useDriverRidesStore(s => s.acceptRide);
  const declineRide = useDriverRidesStore(s => s.declineRide);
  const isAccepting = useDriverRidesStore(s => s.isAccepting);
  const isDeclining = useDriverRidesStore(s => s.isDeclining);
  const driverRidesError = useDriverRidesStore(s => s.error);
  const startPolling = useDriverRidesStore(s => s.startPolling);
  const stopPolling = useDriverRidesStore(s => s.stopPolling);
  useEffect(() => {
    if (driverProfile?.isOnline && driverProfile?.isApproved && principal) {
      startPolling(principal);
    } else {
      stopPolling();
    }
    return () => stopPolling();
  }, [driverProfile?.isOnline, driverProfile?.isApproved, principal, startPolling, stopPolling]);

  // Navigate to DriverEnRoute when driver accepts a ride
  useDriverActiveRideNav();

  const handleToggleOnline = useCallback(
    (value: boolean) => {
      setOnlineStatus(value);
    },
    [setOnlineStatus]
  );

  const handleApplySubmit = useCallback(async () => {
    if (isSubmitting) return;
    const year = parseInt(vehicle.year, 10);
    if (
      !vehicle.make.trim() ||
      !vehicle.model.trim() ||
      !vehicle.color.trim() ||
      !vehicle.licensePlate.trim() ||
      isNaN(year) ||
      year < 2010
    ) {
      setApplyError('Please fill all fields. Year must be 2010 or newer.');
      return;
    }

    setIsSubmitting(true);
    setApplyError(null);

    try {
      await applyToDrive({
        make: vehicle.make.trim(),
        model: vehicle.model.trim(),
        year,
        color: vehicle.color.trim(),
        licensePlate: vehicle.licensePlate.trim(),
        photoUrls: [],
      });
      await refreshUser();
      setShowApplyForm(false);
      setVehicle({ make: '', model: '', year: '', color: '', licensePlate: '' });
    } catch {
      setApplyError('Failed to apply. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, vehicle, applyToDrive, refreshUser]);

  const submitApplyFromKeyboard = (): void => {
    void handleApplySubmit();
  };

  const center = userLocation ?? DEFAULT_CENTER;

  return (
    <View style={styles.container}>
      <View style={styles.topLinks}>
        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => navigation.navigate('Profile')}
          accessibilityLabel="View profile"
        >
          <Text style={styles.historyLinkText}>Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => navigation.navigate('RideHistory')}
          accessibilityLabel="Ride history"
        >
          <Text style={styles.historyLinkText}>Ride history</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.mapContainer}>
        {isLoadingLocation ? (
          <View style={styles.loadingMap}>
            <ActivityIndicator size="large" color={DRIVER_GREEN} />
            <Text style={styles.loadingText}>Getting your location...</Text>
          </View>
        ) : (
          <Map center={center} userLocation={userLocation} accentColor={DRIVER_GREEN} />
        )}
        <DemoLocationBar
          role="driver"
          accentColor={DRIVER_GREEN}
          onChange={() => {
            void fetchLocation(true);
            gpsAggregator.pingNow();
          }}
        />
      </View>

      <View style={styles.card}>
        {isLoading && !driverProfile ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={DRIVER_GREEN} />
            <Text style={styles.loadingLabel}>Loading driver status...</Text>
          </View>
        ) : !driverProfile ? (
          <View style={styles.stateContent}>
            <View style={styles.panelHeader}>
              <View style={styles.panelCopy}>
                <Text style={styles.stateTitle}>Apply to Drive</Text>
                <Text style={styles.stateSubtitle}>
                  Create a driver profile to start accepting ride requests.
                </Text>
              </View>
              <ModeToggle />
            </View>
            <TouchableOpacity
              style={[styles.button, styles.buttonPrimary]}
              onPress={() => setShowApplyForm(true)}
              disabled={isLoading}
              accessibilityLabel="Apply to drive"
            >
              <Text style={styles.buttonTextPrimary}>Apply to Drive</Text>
            </TouchableOpacity>
          </View>
        ) : driverProfile.backgroundCheckStatus === 'pending' ? (
          <View style={styles.stateContent}>
            <View style={styles.panelHeader}>
              <View style={styles.panelCopy}>
                <Text style={styles.stateTitle}>Pending Approval</Text>
                <Text style={styles.stateSubtitle}>
                  Your background check is in progress. You'll be notified when you're approved to
                  go online.
                </Text>
              </View>
              <ModeToggle />
            </View>
          </View>
        ) : driverProfile.backgroundCheckStatus === 'rejected' ? (
          <View style={styles.stateContent}>
            <View style={styles.panelHeader}>
              <View style={styles.panelCopy}>
                <Text style={[styles.stateTitle, styles.stateTitleError]}>Not Approved</Text>
                <Text style={styles.stateSubtitle}>
                  Your application was not approved. Contact support for details.
                </Text>
              </View>
              <ModeToggle />
            </View>
          </View>
        ) : (
          <View style={styles.stateContent}>
            <View style={styles.toggleRow}>
              <View style={styles.onlineBlock}>
                <View style={styles.onlineRow}>
                  <Text style={styles.toggleLabel}>
                    {driverProfile.isOnline ? "You're online" : 'Go online'}
                  </Text>
                  <Switch
                    value={driverProfile.isOnline}
                    onValueChange={handleToggleOnline}
                    disabled={isLoading}
                    trackColor={{ false: '#E0E0E0', true: DRIVER_GREEN }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel="Toggle online status"
                  />
                </View>
                <Text style={styles.toggleHint}>
                  {driverProfile.isOnline
                    ? 'Waiting for ride requests...'
                    : 'Turn on to receive ride requests.'}
                </Text>
              </View>
              <ModeToggle />
            </View>
          </View>
        )}

        {incomingRide && driverProfile?.isOnline && (
          <IncomingRideCard
            ride={incomingRide}
            onAccept={() => acceptRide(incomingRide.id)}
            onDecline={() => declineRide(incomingRide.id)}
            isAccepting={isAccepting}
            isDeclining={isDeclining}
          />
        )}

        {driverRidesError && (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>{driverRidesError}</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => fetchDriverProfile()}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {locationError && (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{locationError}</Text>
          <TouchableOpacity onPress={() => void fetchLocation()} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={showApplyForm}
        animationType="slide"
        transparent
        onRequestClose={() => setShowApplyForm(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Vehicle Information</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              <TextInput
                style={styles.input}
                placeholder="Make (e.g. Toyota)"
                value={vehicle.make}
                onChangeText={t => setVehicle(v => ({ ...v, make: t }))}
                autoCapitalize="words"
                returnKeyType="go"
                onSubmitEditing={submitApplyFromKeyboard}
              />
              <TextInput
                style={styles.input}
                placeholder="Model (e.g. Camry)"
                value={vehicle.model}
                onChangeText={t => setVehicle(v => ({ ...v, model: t }))}
                autoCapitalize="words"
                returnKeyType="go"
                onSubmitEditing={submitApplyFromKeyboard}
              />
              <TextInput
                style={styles.input}
                placeholder="Year (2010 or newer)"
                value={vehicle.year}
                onChangeText={t => setVehicle(v => ({ ...v, year: t }))}
                keyboardType="number-pad"
                returnKeyType="go"
                onSubmitEditing={submitApplyFromKeyboard}
              />
              <TextInput
                style={styles.input}
                placeholder="Color"
                value={vehicle.color}
                onChangeText={t => setVehicle(v => ({ ...v, color: t }))}
                autoCapitalize="words"
                returnKeyType="go"
                onSubmitEditing={submitApplyFromKeyboard}
              />
              <TextInput
                style={styles.input}
                placeholder="License plate"
                value={vehicle.licensePlate}
                onChangeText={t => setVehicle(v => ({ ...v, licensePlate: t }))}
                autoCapitalize="characters"
                returnKeyType="go"
                onSubmitEditing={submitApplyFromKeyboard}
              />
              {applyError && <Text style={styles.applyError}>{applyError}</Text>}
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowApplyForm(false)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmit, isSubmitting && styles.modalSubmitDisabled]}
                onPress={handleApplySubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  topLinks: {
    position: 'absolute',
    top: 12,
    right: 16,
    zIndex: 10,
    flexDirection: 'row',
    gap: 8,
  },
  historyLink: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  historyLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: DRIVER_GREEN,
  },
  mapContainer: {
    flex: 1,
  },
  loadingMap: {
    flex: 1,
    backgroundColor: '#E8E8E8',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#616161',
  },
  card: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loadingLabel: {
    fontSize: 14,
    color: '#616161',
  },
  stateContent: {
    gap: 8,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  stateTitleError: {
    color: '#C62828',
  },
  stateSubtitle: {
    fontSize: 14,
    color: '#616161',
    lineHeight: 20,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  panelCopy: {
    flex: 1,
    minWidth: 0,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  onlineBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  onlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  toggleHint: {
    fontSize: 14,
    color: '#616161',
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonPrimary: {
    backgroundColor: DRIVER_GREEN,
  },
  buttonTextPrimary: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buttonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  buttonTextDisabled: {
    fontSize: 16,
    fontWeight: '600',
    color: '#9E9E9E',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  applyError: {
    fontSize: 14,
    color: '#C62828',
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#E0E0E0',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#616161',
  },
  modalSubmit: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: DRIVER_GREEN,
  },
  modalSubmitDisabled: {
    opacity: 0.7,
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  errorText: {
    fontSize: 14,
    color: '#C62828',
    flex: 1,
  },
  retryButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: DRIVER_GREEN,
  },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFEBEE',
  },
});
