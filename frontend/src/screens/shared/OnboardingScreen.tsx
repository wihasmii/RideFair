/**
 * Onboarding Screen
 *
 * Collects basic profile information from first-time users.
 * Creates user profile on user_canister.
 */

import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthStore } from '../../store/useAuthStore';
import { RIDER_BLUE, BACKGROUND_LIGHT, TEXT_PRIMARY } from '../../theme/colors';

export function OnboardingScreen(): React.JSX.Element {
  const completeOnboarding = useAuthStore(s => s.completeOnboarding);
  const isLoading = useAuthStore(s => s.isLoading);
  const logout = useAuthStore(s => s.logout);

  const signInEmail = useAuthStore(s => s.signInEmail);

  const [name, setName] = useState('');
  const [email, setEmail] = useState(signInEmail ?? '');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async (): Promise<void> => {
    if (isLoading) return;
    setError(null);

    // Basic validation
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email');
      return;
    }
    // Simple email format check
    if (!email.includes('@') || !email.includes('.')) {
      setError('Please enter a valid email');
      return;
    }

    const success = await completeOnboarding(name.trim(), email.trim(), phone.trim());

    if (!success) {
      setError('Something went wrong. Please try again.');
    }
  };

  const submitFromKeyboard = (): void => {
    void handleContinue();
  };

  const handleSignOut = (): void => {
    logout();
  };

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
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.logo}>RideFair</Text>
            <Text style={styles.tagline}>Step 2 of 2</Text>
          </View>

          {/* Main content */}
          <View style={styles.main}>
            <Text style={styles.title}>Create Your Profile</Text>
            <Text style={styles.subtitle}>
              We just need a few details, then you can request a ride. Apply to drive anytime from
              Driver mode.
            </Text>

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="John Smith"
                  placeholderTextColor="#9E9E9E"
                  autoCapitalize="words"
                  autoComplete="name"
                  editable={!isLoading}
                  returnKeyType="go"
                  onSubmitEditing={submitFromKeyboard}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="john@example.com"
                  placeholderTextColor="#9E9E9E"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={!isLoading && !signInEmail}
                  returnKeyType="go"
                  onSubmitEditing={submitFromKeyboard}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Phone Number (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="(555) 123-4567"
                  placeholderTextColor="#9E9E9E"
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  editable={!isLoading}
                  returnKeyType="go"
                  onSubmitEditing={submitFromKeyboard}
                />
              </View>
            </View>

            {/* Error message */}
            {error && <Text style={styles.errorText}>{error}</Text>}

            {/* Continue button */}
            <TouchableOpacity
              style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
              onPress={handleContinue}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Continue</Text>
              )}
            </TouchableOpacity>

            {/* Sign out link */}
            <TouchableOpacity
              style={styles.signOutButton}
              onPress={handleSignOut}
              disabled={isLoading}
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
    color: RIDER_BLUE,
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
    fontSize: 24,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#616161',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  form: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    marginBottom: 8,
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
    color: '#D32F2F',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  primaryButton: {
    backgroundColor: RIDER_BLUE,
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
    paddingVertical: 12,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 14,
    color: '#616161',
  },
});
