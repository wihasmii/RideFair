import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Driver home: "Go Online" — placeholder until we add toggle and availability.
 */
export function DriverHomeScreen(): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Go Online</Text>
      <Text style={styles.subtitle}>
        Turn on availability to receive ride requests.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#212121',
    textAlign: 'center',
  },
});
