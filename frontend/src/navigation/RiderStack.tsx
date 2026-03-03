import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RiderHomeScreen } from '../screens/rider/RiderHomeScreen';
import { RequestScreen } from '../screens/rider/RequestScreen';
import { WaitingScreen } from '../screens/rider/WaitingScreen';

export type RiderStackParamList = {
  RiderHome: undefined;
  Request: undefined;
  Waiting: { rideId: string };
};

const Stack = createNativeStackNavigator<RiderStackParamList>();

/**
 * Stack for Rider mode: Home (Where to?), Request (confirmation), Waiting, later Tracking.
 */
export function RiderStack(): React.JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="RiderHome" component={RiderHomeScreen} />
      <Stack.Screen name="Request" component={RequestScreen} />
      <Stack.Screen name="Waiting" component={WaitingScreen} />
    </Stack.Navigator>
  );
}
