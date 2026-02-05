import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DriverHomeScreen } from '../screens/driver/DriverHomeScreen';

export type DriverStackParamList = {
  DriverHome: undefined;
};

const Stack = createNativeStackNavigator<DriverStackParamList>();

/**
 * Stack for Driver mode: Home (Go Online) and later Request, Navigation, ActiveRide.
 */
export function DriverStack(): React.JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="DriverHome" component={DriverHomeScreen} />
    </Stack.Navigator>
  );
}
