import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RiderHomeScreen } from '../screens/rider/RiderHomeScreen';

export type RiderStackParamList = {
  RiderHome: undefined;
};

const Stack = createNativeStackNavigator<RiderStackParamList>();

/**
 * Stack for Rider mode: Home (Where to?) and later Request, Waiting, Tracking.
 */
export function RiderStack(): React.JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="RiderHome" component={RiderHomeScreen} />
    </Stack.Navigator>
  );
}
