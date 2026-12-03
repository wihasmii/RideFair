/**
 * Compact Rider / Driver mode control for the home bottom panels.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useAppModeStore } from '../../store/useAppModeStore';
import { DRIVER_GREEN, RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

export function ModeToggle(): React.JSX.Element {
  const mode = useAppModeStore(s => s.mode);
  const setMode = useAppModeStore(s => s.setMode);
  const isRider = mode === 'rider';

  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel="App mode">
      <TouchableOpacity
        style={[styles.option, isRider && styles.optionActiveRider]}
        onPress={() => setMode('rider')}
        accessibilityRole="tab"
        accessibilityState={{ selected: isRider }}
        accessibilityLabel="Rider mode"
      >
        <Text style={[styles.optionText, isRider && styles.optionTextActive]}>Rider</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.option, !isRider && styles.optionActiveDriver]}
        onPress={() => setMode('driver')}
        accessibilityRole="tab"
        accessibilityState={{ selected: !isRider }}
        accessibilityLabel="Driver mode"
      >
        <Text style={[styles.optionText, !isRider && styles.optionTextActive]}>Driver</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: '#EEEEEE',
    borderRadius: 20,
    padding: 3,
    alignSelf: 'center',
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 17,
    minWidth: 64,
    alignItems: 'center',
  },
  optionActiveRider: {
    backgroundColor: RIDER_BLUE,
  },
  optionActiveDriver: {
    backgroundColor: DRIVER_GREEN,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
});
