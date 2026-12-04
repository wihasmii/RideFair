import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

import type { AppMode } from '../types';

/** How long the toggle pill and mode banner take to blend between modes. */
export const MODE_SWITCH_MS = 220;

/**
 * Animated progress for the current mode: 0 is rider, 1 is driver.
 * Starts at the current mode so a freshly mounted control does not animate in.
 */
export function useModeTransition(mode: AppMode): Animated.Value {
  const target = mode === 'driver' ? 1 : 0;
  const progress = useRef(new Animated.Value(target)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: target,
      duration: MODE_SWITCH_MS,
      easing: Easing.out(Easing.cubic),
      // Colors cannot run on the native driver.
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, target]);

  return progress;
}
