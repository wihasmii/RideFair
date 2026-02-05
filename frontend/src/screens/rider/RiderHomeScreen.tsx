import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Rider home: "Where to?" — placeholder until we add search and map.
 */
export function RiderHomeScreen(): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Where to?</Text>
      <Text style={styles.subtitle}>
        Enter your destination to request a ride.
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
