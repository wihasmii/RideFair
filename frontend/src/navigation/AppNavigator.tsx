import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { MODE_SWITCH_MS } from '../hooks/useModeTransition';
import { useAppModeStore } from '../store/useAppModeStore';
import { RiderStack } from './RiderStack';
import { DriverStack } from './DriverStack';

const FADE_OUT_MS = 160;
const FADE_IN_MS = 220;

/**
 * Root navigator: switches between Rider and Driver stacks based on app mode.
 * Mode toggle lives in App.tsx above this; swapping stacks keeps each mode's
 * screen hierarchy separate.
 *
 * The outgoing stack stays mounted while the toggle slides, then fades out
 * before the other stack mounts. Only one stack is ever mounted, so leaving
 * Driver mode still stops GPS pings and ride polling. The outgoing stack
 * ignores touches so it cannot act (e.g. accept a ride) for the wrong mode.
 */
export function AppNavigator(): React.JSX.Element {
  const mode = useAppModeStore(state => state.mode);
  const [shownMode, setShownMode] = useState(mode);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';

    if (mode === shownMode) {
      const fadeIn = Animated.timing(opacity, {
        toValue: 1,
        duration: FADE_IN_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver,
      });
      // Map setup blocks the thread right after mount; a fade started then
      // would mostly elapse while frozen and appear to pop in.
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => fadeIn.start());
      });
      return () => {
        cancelAnimationFrame(frame);
        fadeIn.stop();
      };
    }

    const fadeOut = Animated.sequence([
      Animated.delay(MODE_SWITCH_MS),
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        easing: Easing.in(Easing.quad),
        useNativeDriver,
      }),
    ]);
    fadeOut.start(({ finished }) => {
      if (finished) setShownMode(mode);
    });
    return () => fadeOut.stop();
  }, [mode, shownMode, opacity]);

  return (
    <Animated.View
      style={[styles.container, { opacity }]}
      pointerEvents={mode === shownMode ? 'auto' : 'none'}
    >
      <NavigationContainer>
        {shownMode === 'rider' ? <RiderStack /> : <DriverStack />}
      </NavigationContainer>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
