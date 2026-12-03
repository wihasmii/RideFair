/**
 * Rider home: "Where to?" with map, destination search, and fare estimate.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { FareEstimateCard } from '../../components/common/FareEstimateCard';
import { DestinationSearch } from '../../components/common/DestinationSearch';
import { DemoLocationBar } from '../../components/common/DemoLocationBar';
import { Map } from '../../components/common/Map';
import { ModeToggle } from '../../components/common/ModeToggle';
import {
  getCurrentPosition,
  getLastKnownPosition,
  requestPermissions,
  type Coordinates,
  type GetLocationResult,
} from '../../services/location';
import { getDirections } from '../../services/mapbox';
import { getDemoLocation } from '../../services/demoLocation';
import { calculateFare } from '../../utils/fare';
import { useRideStore } from '../../store/useRideStore';
import { RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';
import type { RiderStackParamList } from '../../navigation/RiderStack';
import type { GeocodeFeature } from '../../services/mapbox';

const DEFAULT_CENTER: Coordinates = { lat: 38.9072, lon: -77.0369 };

type Nav = NativeStackNavigationProp<RiderStackParamList, 'RiderHome'>;

export function RiderHomeScreen(): React.JSX.Element {
  const navigation = useNavigation<Nav>();
  const [initialLocation] = useState(getLastKnownPosition);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(initialLocation);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(initialLocation === null);
  const [isFetchingFare, setIsFetchingFare] = useState(false);

  const dropoff = useRideStore(s => s.dropoff);
  const estimatedFare = useRideStore(s => s.estimatedFare);
  const setPickup = useRideStore(s => s.setPickup);
  const setDropoff = useRideStore(s => s.setDropoff);
  const setEstimatedFare = useRideStore(s => s.setEstimatedFare);

  const fetchLocation = useCallback(async (silent = false): Promise<Coordinates | null> => {
    if (!silent) setIsLoadingLocation(true);
    setLocationError(null);

    const granted = await requestPermissions();
    if (!granted && !getDemoLocation()) {
      setLocationError('Location permission denied. Pick a demo location instead.');
      setIsLoadingLocation(false);
      return null;
    }

    const result: GetLocationResult = await getCurrentPosition();
    if (result.ok) {
      setUserLocation(result.coords);
      setIsLoadingLocation(false);
      return result.coords;
    }

    const msg =
      result.error === 'permission_denied'
        ? 'Location permission denied'
        : result.error === 'timeout'
          ? 'Location request timed out'
          : 'Unable to get location';
    setLocationError(msg);
    setIsLoadingLocation(false);
    return null;
  }, []);

  useEffect(() => {
    void fetchLocation(initialLocation !== null);
  }, [fetchLocation, initialLocation]);

  const estimateFareFrom = useCallback(
    async (from: Coordinates, to: { lat: number; lon: number }) => {
      setIsFetchingFare(true);
      const dir = await getDirections(
        { lat: from.lat, lon: from.lon },
        { lat: to.lat, lon: to.lon }
      );
      setIsFetchingFare(false);
      if (dir) {
        setEstimatedFare(calculateFare(dir.distanceKm, dir.durationSec));
      } else {
        setEstimatedFare(null);
      }
    },
    [setEstimatedFare]
  );

  const handleDestinationSelect = useCallback(
    async (feature: GeocodeFeature | null) => {
      if (!feature) {
        setDropoff(null);
        setEstimatedFare(null);
        return;
      }

      const dropoffLoc = {
        lat: feature.center[1],
        lon: feature.center[0],
        address: feature.place_name,
      };
      setDropoff(dropoffLoc);

      if (!userLocation) {
        setEstimatedFare(null);
        return;
      }

      // Same landmark as demo GPS (e.g. Georgetown → Georgetown) collapses navigation.
      if (
        Math.abs(userLocation.lat - dropoffLoc.lat) < 0.0003 &&
        Math.abs(userLocation.lon - dropoffLoc.lon) < 0.0003
      ) {
        setPickup(null);
        setEstimatedFare(null);
        setLocationError('Pick a destination different from your current location.');
        return;
      }

      setLocationError(null);
      setPickup({
        lat: userLocation.lat,
        lon: userLocation.lon,
        address: 'Current location',
      });
      await estimateFareFrom(userLocation, dropoffLoc);
    },
    [userLocation, setPickup, setDropoff, setEstimatedFare, estimateFareFrom]
  );

  const handleDemoLocationChange = useCallback(async () => {
    const coords = await fetchLocation(true);
    if (!coords || !dropoff) return;

    setPickup({
      lat: coords.lat,
      lon: coords.lon,
      address: 'Current location',
    });

    if (
      Math.abs(coords.lat - dropoff.lat) < 0.0003 &&
      Math.abs(coords.lon - dropoff.lon) < 0.0003
    ) {
      setEstimatedFare(null);
      setLocationError('Pick a destination different from your current location.');
      return;
    }

    setLocationError(null);
    await estimateFareFrom(coords, dropoff);
  }, [fetchLocation, dropoff, setPickup, setEstimatedFare, estimateFareFrom]);

  const handleRequestRide = useCallback(() => {
    navigation.navigate('Request');
  }, [navigation]);

  const handlePastRides = useCallback(() => {
    navigation.navigate('RideHistory');
  }, [navigation]);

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
          onPress={handlePastRides}
          accessibilityLabel="Past rides"
        >
          <Text style={styles.historyLinkText}>Past rides</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.mapContainer}>
        {isLoadingLocation ? (
          <View style={styles.loadingMap}>
            <ActivityIndicator size="large" color={RIDER_BLUE} />
            <Text style={styles.loadingText}>Getting your location...</Text>
          </View>
        ) : (
          <Map center={center} userLocation={userLocation} />
        )}
        <DemoLocationBar
          role="rider"
          accentColor={RIDER_BLUE}
          onChange={() => void handleDemoLocationChange()}
        />
      </View>

      <View style={styles.searchBar}>
        <View style={styles.searchRow}>
          <View style={styles.searchMain}>
            <Text style={styles.searchLabel}>Where to?</Text>
            <DestinationSearch
              userLocation={userLocation}
              onSelect={handleDestinationSelect}
              selectedAddress={dropoff?.address}
            />
          </View>
          <ModeToggle />
        </View>
      </View>

      {estimatedFare && (
        <FareEstimateCard
          fare={estimatedFare}
          onRequestRide={handleRequestRide}
          isLoading={isFetchingFare}
        />
      )}

      {locationError && (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{locationError}</Text>
          <TouchableOpacity onPress={() => void fetchLocation()} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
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
    color: RIDER_BLUE,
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
  searchBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchMain: {
    flex: 1,
    minWidth: 0,
  },
  searchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    marginBottom: 8,
  },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFEBEE',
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
    color: RIDER_BLUE,
  },
});
