import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';

import { useAppModeStore } from './src/store/useAppModeStore';
import { RIDER_BLUE, DRIVER_GREEN, BACKGROUND_LIGHT, TEXT_PRIMARY } from './src/theme/colors';

export default function App() {
  const mode = useAppModeStore((state) => state.mode);
  const toggleMode = useAppModeStore((state) => state.toggleMode);

  const isRider = mode === 'rider';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.container, { backgroundColor: BACKGROUND_LIGHT }]}>
      <View
        style={[
          styles.modeBanner,
          { backgroundColor: isRider ? RIDER_BLUE : DRIVER_GREEN },
        ]}
      >
        <Text style={styles.modeText}>{isRider ? 'Rider mode' : 'Driver mode'}</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>CabFair</Text>
        <Text style={styles.subtitle}>
          This is a temporary home screen while we build navigation.
        </Text>

        <TouchableOpacity onPress={toggleMode} style={styles.toggleButton}>
          <Text style={styles.toggleButtonText}>
            Switch to {isRider ? 'Driver' : 'Rider'} mode
          </Text>
        </TouchableOpacity>
      </View>

      <StatusBar style="auto" />
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  modeBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  modeText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    color: TEXT_PRIMARY,
    textAlign: 'center',
    marginBottom: 24,
  },
  toggleButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: TEXT_PRIMARY,
  },
  toggleButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

