import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DriverEnRouteScreen } from '../screens/driver/DriverEnRouteScreen';
import { DriverHomeScreen } from '../screens/driver/DriverHomeScreen';
import { ProfileScreen } from '../screens/shared/ProfileScreen';
import { ReceiptScreen } from '../screens/shared/ReceiptScreen';
import { RideHistoryScreen } from '../screens/shared/RideHistoryScreen';
import { useDriverRidesStore } from '../store/useDriverRidesStore';

export type DriverStackParamList = {
  DriverHome: undefined;
  DriverEnRoute: undefined;
  Profile: undefined;
  RideHistory: undefined;
  Receipt: { rideId: string };
};

const Stack = createNativeStackNavigator<DriverStackParamList>();

/**
 * Stack for Driver mode: Home (Go Online), IncomingRideCard overlay, ActiveRide.
 */
export function DriverStack(): React.JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="DriverHome" component={DriverHomeScreen} />
      <Stack.Screen name="DriverEnRoute" component={DriverEnRouteScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="RideHistory" component={RideHistoryScreen} />
      <Stack.Screen name="Receipt" component={ReceiptScreen} />
    </Stack.Navigator>
  );
}

/**
 * Hook to navigate to DriverEnRoute when active ride exists.
 * Used by DriverHomeScreen to redirect after accept.
 */
export function useDriverActiveRideNav(): void {
  const navigation = useNavigation<NativeStackNavigationProp<DriverStackParamList>>();
  const activeRide = useDriverRidesStore(s => s.activeRide);

  useEffect(() => {
    if (activeRide) {
      navigation.navigate('DriverEnRoute');
    }
  }, [activeRide, navigation]);
}
