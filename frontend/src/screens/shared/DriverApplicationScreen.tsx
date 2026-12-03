/**
 * Driver application step in the linear onboarding flow.
 * Shown after profile creation so every new account can drive.
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthStore } from '../../store/useAuthStore';
import { useDriverStore } from '../../store/useDriverStore';
import { DRIVER_GREEN, BACKGROUND_LIGHT, TEXT_PRIMARY } from '../../theme/colors';

export function DriverApplicationScreen(): React.JSX.Element {
  const completeDriverApplication = useAuthStore(s => s.completeDriverApplication);
  const logout = useAuthStore(s => s.logout);
  const applyToDrive = useDriverStore(s => s.applyToDrive);
  const isLoading = useDriverStore(s => s.isLoading);

  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (): Promise<void> => {
    setError(null);
    const yearNum = parseInt(year, 10);
    if (!make.trim() || !model.trim() || !color.trim() || !licensePlate.trim()) {
      setError('Please fill in every vehicle field.');
      return;
    }
    if (!Number.isFinite(yearNum) || yearNum < 2010 || yearNum > new Date().getFullYear() + 1) {
      setError('Enter a vehicle year of 2010 or newer.');
      return;
    }

    setIsSubmitting(true);
    try {
      await applyToDrive({
        make: make.trim(),
        model: model.trim(),
        year: yearNum,
        color: color.trim(),
        licensePlate: licensePlate.trim(),
        photoUrls: [],
      });
      completeDriverApplication();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const busy = isLoading || isSubmitting;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.logo}>RideFair</Text>
            <Text style={styles.tagline}>Step 3 of 3</Text>
          </View>

          <View style={styles.main}>
            <Text style={styles.title}>Apply to Drive</Text>
            <Text style={styles.subtitle}>
              Add your vehicle so you can switch into Driver mode when you want to earn.
            </Text>

            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Make</Text>
                <TextInput
                  style={styles.input}
                  value={make}
                  onChangeText={setMake}
                  placeholder="Toyota"
                  placeholderTextColor="#9E9E9E"
                  autoCapitalize="words"
                  editable={!busy}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Model</Text>
                <TextInput
                  style={styles.input}
                  value={model}
                  onChangeText={setModel}
                  placeholder="Camry"
                  placeholderTextColor="#9E9E9E"
                  autoCapitalize="words"
                  editable={!busy}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Year</Text>
                <TextInput
                  style={styles.input}
                  value={year}
                  onChangeText={setYear}
                  placeholder="2018"
                  placeholderTextColor="#9E9E9E"
                  keyboardType="number-pad"
                  editable={!busy}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Color</Text>
                <TextInput
                  style={styles.input}
                  value={color}
                  onChangeText={setColor}
                  placeholder="Silver"
                  placeholderTextColor="#9E9E9E"
                  autoCapitalize="words"
                  editable={!busy}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>License plate</Text>
                <TextInput
                  style={styles.input}
                  value={licensePlate}
                  onChangeText={setLicensePlate}
                  placeholder="ABC-1234"
                  placeholderTextColor="#9E9E9E"
                  autoCapitalize="characters"
                  editable={!busy}
                />
              </View>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.primaryButton, busy && styles.buttonDisabled]}
              onPress={() => {
                void handleSubmit();
              }}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Submit driver application"
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Continue</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.signOutButton}
              onPress={() => {
                void logout();
              }}
              disabled={busy}
            >
              <Text style={styles.signOutText}>Sign in with a different account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND_LIGHT,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 24,
  },
  logo: {
    fontSize: 36,
    fontWeight: '700',
    color: DRIVER_GREEN,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 14,
    color: '#757575',
    marginTop: 4,
  },
  main: {
    flex: 1,
    paddingBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#616161',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  form: {
    gap: 12,
    marginBottom: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#616161',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  errorText: {
    color: '#C62828',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: DRIVER_GREEN,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  signOutButton: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 14,
    color: '#616161',
  },
});
