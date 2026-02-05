import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAppModeStore } from '../store/useAppModeStore';
import { RiderStack } from './RiderStack';
import { DriverStack } from './DriverStack';

/**
 * Root navigator: switches between Rider and Driver stacks based on app mode.
 * Mode toggle lives in App.tsx above this; swapping stacks keeps each mode's
 * screen hierarchy separate.
 */
export function AppNavigator(): React.JSX.Element {
  const mode = useAppModeStore((state) => state.mode);
  const isRider = mode === 'rider';

  return (
    <NavigationContainer>
      {isRider ? <RiderStack /> : <DriverStack />}
    </NavigationContainer>
  );
}
