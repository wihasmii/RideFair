/**
 * Compact Rider / Driver mode control for the home bottom panels.
 */

import React from 'react';
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native';

import { useModeTransition } from '../../hooks/useModeTransition';
import { useAppModeStore } from '../../store/useAppModeStore';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

const OPTION_WIDTH = 68;
const TRACK_PADDING = 3;

export function ModeToggle(): React.JSX.Element {
  const mode = useAppModeStore(s => s.mode);
  const setMode = useAppModeStore(s => s.setMode);
  const isRider = mode === 'rider';
  const progress = useModeTransition(mode);

  const pillColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [RIDER_BLUE, DRIVER_GREEN],
  });
  const pillOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, OPTION_WIDTH],
  });
  const riderTextColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['#FFFFFF', TEXT_PRIMARY],
  });
  const driverTextColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [TEXT_PRIMARY, '#FFFFFF'],
  });

  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel="App mode">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pill,
          { backgroundColor: pillColor, transform: [{ translateX: pillOffset }] },
        ]}
      />
      <TouchableOpacity
        style={styles.option}
        onPress={() => setMode('rider')}
        accessibilityRole="tab"
        accessibilityState={{ selected: isRider }}
        accessibilityLabel="Rider mode"
      >
        <Animated.Text style={[styles.optionText, { color: riderTextColor }]}>Rider</Animated.Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.option}
        onPress={() => setMode('driver')}
        accessibilityRole="tab"
        accessibilityState={{ selected: !isRider }}
        accessibilityLabel="Driver mode"
      >
        <Animated.Text style={[styles.optionText, { color: driverTextColor }]}>
          Driver
        </Animated.Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: '#EEEEEE',
    borderRadius: 20,
    padding: TRACK_PADDING,
    alignSelf: 'center',
  },
  pill: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    width: OPTION_WIDTH,
    borderRadius: 17,
  },
  option: {
    width: OPTION_WIDTH,
    paddingVertical: 8,
    alignItems: 'center',
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
