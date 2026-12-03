import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';

import { initMapbox } from '@/utils/initMapbox';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AuthStack } from './src/navigation/AuthStack';
import { DriverApplicationScreen } from './src/screens/shared/DriverApplicationScreen';
import { OnboardingScreen } from './src/screens/shared/OnboardingScreen';
import { useAppModeStore } from './src/store/useAppModeStore';
import { useAuthStore } from './src/store/useAuthStore';
import { RIDER_BLUE, DRIVER_GREEN, BACKGROUND_LIGHT } from './src/theme/colors';

export default function App(): React.JSX.Element {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const isLoading = useAuthStore(s => s.isLoading);
  const needsOnboarding = useAuthStore(s => s.needsOnboarding);
  const needsDriverApplication = useAuthStore(s => s.needsDriverApplication);
  const initialize = useAuthStore(s => s.initialize);
  const logout = useAuthStore(s => s.logout);
  const mode = useAppModeStore(state => state.mode);
  const toggleMode = useAppModeStore(state => state.toggleMode);

  // Initialize Mapbox access token (native only; web skips to avoid mapbox-gl.css bundling)
  useEffect(() => {
    const token =
      typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_MAPBOX_TOKEN
        ? process.env.EXPO_PUBLIC_MAPBOX_TOKEN
        : '';
    if (token) {
      initMapbox(token);
    }
  }, []);

  // Initialize auth on app start - checks for existing valid session
  useEffect(() => {
    initialize();
  }, [initialize]);

  const isRider = mode === 'rider';

  // Show loading state while checking for existing session.
  // Guard on isLoading alone — initialize() sets isAuthenticated before it
  // finishes the canister fetch, so checking both would flash the home screen.
  if (isLoading) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingLogo}>RideFair</Text>
          <ActivityIndicator size="large" color={RIDER_BLUE} style={styles.spinner} />
        </View>
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  // Not authenticated - show login
  if (!isAuthenticated) {
    return (
      <SafeAreaProvider>
        <NavigationContainer>
          <AuthStack />
        </NavigationContainer>
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  // Authenticated but needs to complete profile setup
  if (needsOnboarding) {
    return (
      <SafeAreaProvider>
        <OnboardingScreen />
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  // Linear onboarding: profile creation is followed by driver application
  if (needsDriverApplication) {
    return (
      <SafeAreaProvider>
        <DriverApplicationScreen />
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  const handleLogout = (): void => {
    logout();
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.container, { backgroundColor: BACKGROUND_LIGHT }]}>
        <View style={[styles.modeBanner, { backgroundColor: isRider ? RIDER_BLUE : DRIVER_GREEN }]}>
          <Text style={styles.modeText}>{isRider ? 'Rider mode' : 'Driver mode'}</Text>
        </View>

        <View style={styles.toggleRow}>
          <TouchableOpacity onPress={toggleMode} style={styles.toggleButton}>
            <Text style={styles.toggleButtonText}>
              Switch to {isRider ? 'Driver' : 'Rider'} mode
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={styles.signOutButton}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.navContainer}>
          <AppNavigator />
        </View>

        <StatusBar style="auto" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BACKGROUND_LIGHT,
  },
  loadingLogo: {
    fontSize: 36,
    fontWeight: '700',
    color: RIDER_BLUE,
    letterSpacing: -1,
  },
  spinner: {
    marginTop: 24,
  },
  modeBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  modeText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
    textAlign: 'center',
  },
  toggleRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 12,
  },
  toggleButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#212121',
  },
  toggleButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  signOutButton: {
    paddingVertical: 8,
  },
  signOutText: {
    fontSize: 14,
    color: '#616161',
  },
  navContainer: {
    flex: 1,
  },
});
