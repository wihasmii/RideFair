/**
 * Login Screen
 *
 * Simple authentication UI that triggers NFID login flow.
 * No crypto jargon - users see "Sign in with Email" (per CLAUDE.md).
 */

import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isDevMode } from '../../services/auth';
import { useAuthStore } from '../../store/useAuthStore';
import { RIDER_BLUE, BACKGROUND_LIGHT, TEXT_PRIMARY } from '../../theme/colors';
import { normalizeSignInEmail } from '../../utils/demoSignIn';

export function LoginScreen(): React.JSX.Element {
  const login = useAuthStore(s => s.login);
  const isLoading = useAuthStore(s => s.isLoading);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const demoSignIn = isDevMode();

  const handleSignIn = async (): Promise<void> => {
    if (isLoading) return;
    setError(null);
    if (demoSignIn) {
      const normalized = normalizeSignInEmail(email);
      if (!normalized) {
        setError('Enter a valid email to sign in.');
        return;
      }
      const success = await login(normalized);
      if (!success) {
        setError('Sign in failed. Check that the local services are running.');
      }
      return;
    }
    await login();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>RideFair</Text>
          <Text style={styles.tagline}>Step 1 of 2 · Transparent rides, fair earnings</Text>
        </View>

        <View style={styles.main}>
          <Text style={styles.title}>Welcome</Text>
          <Text style={styles.subtitle}>
            {demoSignIn
              ? 'Enter your email to begin. Next you will create a profile.'
              : 'Sign in to begin. Next you will create a profile.'}
          </Text>

          {demoSignIn ? (
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#9E9E9E"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!isLoading}
              returnKeyType="go"
              onSubmitEditing={() => {
                void handleSignIn();
              }}
              accessibilityLabel="Email"
            />
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
            onPress={() => {
              void handleSignIn();
            }}
            disabled={isLoading}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {demoSignIn ? 'Sign in' : 'Sign in with Email'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={styles.infoText}>
            {demoSignIn
              ? 'Use the same email to return to this account. A different email is a different profile.'
              : "You'll be redirected to sign in securely.\nNo password needed - just verify your email."}
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND_LIGHT,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 32,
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
    justifyContent: 'center',
    paddingBottom: 48,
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
    marginBottom: 32,
    lineHeight: 24,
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
    marginBottom: 12,
  },
  errorText: {
    color: '#C62828',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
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
  infoText: {
    fontSize: 13,
    color: '#9E9E9E',
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    paddingBottom: 24,
  },
  footerText: {
    fontSize: 12,
    color: '#9E9E9E',
    textAlign: 'center',
    lineHeight: 18,
  },
});
