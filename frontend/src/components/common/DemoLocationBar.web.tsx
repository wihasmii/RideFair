/**
 * Web demo control: pick a DC preset so rider and driver can be in different places.
 */

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  getDemoLocation,
  presetIdFor,
  presetsForRole,
  setDemoLocation,
  subscribeDemoLocation,
  type DemoLocationRole,
} from '../../services/demoLocation';
import { TEXT_PRIMARY } from '../../theme/colors';

export interface DemoLocationBarProps {
  role: DemoLocationRole;
  accentColor: string;
  onChange?: () => void;
}

export function DemoLocationBar({
  role,
  accentColor,
  onChange,
}: DemoLocationBarProps): React.JSX.Element {
  const presets = presetsForRole(role);
  const [activeId, setActiveId] = useState<string | null>(() =>
    presetIdFor(getDemoLocation(), role)
  );

  useEffect(() => {
    return subscribeDemoLocation(() => {
      setActiveId(presetIdFor(getDemoLocation(), role));
    });
  }, [role]);

  return (
    <View style={styles.wrap} accessibilityLabel="Demo location">
      <Text style={styles.label}>Demo location</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {presets.map(preset => {
          const selected = activeId === preset.id;
          return (
            <TouchableOpacity
              key={preset.id}
              style={[
                styles.chip,
                selected && { backgroundColor: accentColor, borderColor: accentColor },
              ]}
              onPress={() => {
                setDemoLocation(preset.coords);
                onChange?.();
              }}
              accessibilityLabel={preset.label}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {preset.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.chip, activeId === null && styles.chipMuted]}
          onPress={() => {
            setDemoLocation(null);
            onChange?.();
          }}
          accessibilityLabel="Use device GPS"
        >
          <Text style={styles.chipText}>Device GPS</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 52,
    left: 12,
    right: 12,
    zIndex: 11,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 4,
    marginLeft: 2,
  },
  row: {
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipMuted: {
    borderColor: '#BDBDBD',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
});
