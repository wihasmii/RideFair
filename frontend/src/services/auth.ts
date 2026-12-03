/**
 * NFID Authentication Service
 *
 * Handles authentication with different strategies:
 * - Web (dev): Local identity generation for testing
 * - Native: Browser-based NFID flow with deep link callback
 *
 * The local identity on web comes from the email entered at sign-in, so signing
 * out requires that email again. The same email returns the same account.
 */

import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { Ed25519KeyIdentity, DelegationChain, DelegationIdentity } from '@dfinity/identity';

import { normalizeSignInEmail, seedFromEmail } from '../utils/demoSignIn';

// Storage keys
const SESSION_KEY_STORAGE = 'ridefair_session_key';
const DELEGATION_STORAGE = 'ridefair_delegation';
const DEV_AUTH_STORAGE = 'ridefair_dev_auth';

// NFID configuration (for native flow)
const NFID_ORIGIN = 'https://nfid.one';
const APP_NAME = 'RideFair';

// Deep link scheme configured in app.json
const CALLBACK_URL = Linking.createURL('auth');

// Use dev mode on web (NFID embed SDK requires iframe which doesn't work well in RN Web)
const USE_DEV_MODE = Platform.OS === 'web';

/**
 * Platform-aware secure storage.
 * Uses SecureStore on native, localStorage on web.
 */
const storage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

/**
 * Result returned after successful authentication
 */
export interface AuthResult {
  principal: string;
  delegationExpiry: number;
  /** Set for web demo sign-in. Absent for the native email flow. */
  email?: string;
}

/**
 * Get or create a session key pair.
 * The private key is stored and reused across sessions.
 */
async function getOrCreateSessionKey(): Promise<Ed25519KeyIdentity> {
  try {
    const stored = await storage.getItem(SESSION_KEY_STORAGE);
    if (stored) {
      const keyData = JSON.parse(stored);
      return Ed25519KeyIdentity.fromJSON(JSON.stringify(keyData));
    }
  } catch (error) {
    console.warn('Failed to restore session key, creating new one:', error);
  }

  // Generate new key pair
  const identity = Ed25519KeyIdentity.generate();

  // Store for future use
  const keyJson = identity.toJSON();
  await storage.setItem(SESSION_KEY_STORAGE, JSON.stringify(keyJson));

  return identity;
}

interface StoredDevAuth {
  principal: string;
  expiry: number;
  email?: string;
}

function parseStoredDevAuth(raw: string): StoredDevAuth | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (!('principal' in parsed) || !('expiry' in parsed)) return null;
    const principal = (parsed as { principal: unknown }).principal;
    const expiry = (parsed as { expiry: unknown }).expiry;
    if (typeof principal !== 'string' || typeof expiry !== 'number') return null;
    const emailValue = 'email' in parsed ? (parsed as { email: unknown }).email : undefined;
    const email = typeof emailValue === 'string' ? emailValue : undefined;
    return { principal, expiry, email };
  } catch {
    return null;
  }
}

/**
 * DEV MODE: Sign in with an email.
 * The same email always restores the same account. Logout clears it, so the
 * next sign-in has to enter an email again.
 */
async function devModeLogin(email: string): Promise<AuthResult | null> {
  const normalized = normalizeSignInEmail(email);
  if (!normalized) return null;

  console.log('[Auth] Using dev mode - signing in with email');

  const identity = Ed25519KeyIdentity.generate(await seedFromEmail(normalized));
  const principal = identity.getPrincipal().toText();
  await storage.setItem(SESSION_KEY_STORAGE, JSON.stringify(identity.toJSON()));

  const devAuth: StoredDevAuth = {
    principal,
    email: normalized,
    expiry: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  await storage.setItem(DEV_AUTH_STORAGE, JSON.stringify(devAuth));

  console.log('[Auth] Dev mode principal:', principal);

  return {
    principal,
    delegationExpiry: devAuth.expiry,
    email: normalized,
  };
}

/**
 * DEV MODE: Check for existing dev session.
 */
async function getDevModeAuth(): Promise<AuthResult | null> {
  try {
    const stored = await storage.getItem(DEV_AUTH_STORAGE);
    if (!stored) return null;

    const devAuth = parseStoredDevAuth(stored);
    if (!devAuth) return null;

    // Check if expired
    if (Date.now() > devAuth.expiry) {
      await storage.deleteItem(DEV_AUTH_STORAGE);
      return null;
    }

    return {
      principal: devAuth.principal,
      delegationExpiry: devAuth.expiry,
      email: devAuth.email,
    };
  } catch {
    return null;
  }
}

/**
 * Build the NFID authentication URL for native flow.
 */
function buildNFIDUrl(sessionPublicKey: Uint8Array): string {
  const pubKeyHex = Array.from(sessionPublicKey)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  const params = new URLSearchParams({
    applicationName: APP_NAME,
    sessionPublicKey: pubKeyHex,
    derivationOrigin: CALLBACK_URL,
    maxTimeToLive: String(7 * 24 * 60 * 60 * 1000000000),
  });

  return `${NFID_ORIGIN}/authenticate?${params.toString()}`;
}

/**
 * Parse the delegation chain from the callback URL.
 */
function parseDelegationFromUrl(url: string): DelegationChain | null {
  try {
    const parsed = Linking.parse(url);
    const delegationParam = parsed.queryParams?.delegation;

    if (!delegationParam || typeof delegationParam !== 'string') {
      console.error('[Auth] No delegation in callback URL');
      return null;
    }

    const delegationJson = decodeURIComponent(delegationParam);
    return DelegationChain.fromJSON(delegationJson);
  } catch (error) {
    console.error('[Auth] Failed to parse delegation from URL:', error);
    return null;
  }
}

/**
 * Store the delegation chain for persistence.
 */
async function storeDelegation(delegation: DelegationChain): Promise<void> {
  const json = JSON.stringify(delegation.toJSON());
  await storage.setItem(DELEGATION_STORAGE, json);
}

/**
 * Load a previously stored delegation chain.
 */
async function loadStoredDelegation(): Promise<DelegationChain | null> {
  try {
    const stored = await storage.getItem(DELEGATION_STORAGE);
    if (!stored) return null;

    const delegation = DelegationChain.fromJSON(JSON.parse(stored));

    const expiryNs = delegation.delegations[0]?.delegation.expiration;
    if (expiryNs) {
      const expiryMs = Number(expiryNs / BigInt(1000000));
      if (Date.now() > expiryMs) {
        console.log('[Auth] Stored delegation has expired');
        await storage.deleteItem(DELEGATION_STORAGE);
        return null;
      }
    }

    return delegation;
  } catch (error) {
    console.error('[Auth] Failed to load stored delegation:', error);
    return null;
  }
}

/**
 * NATIVE MODE: Start the NFID login flow via browser.
 */
async function nativeLogin(): Promise<AuthResult | null> {
  try {
    const sessionKey = await getOrCreateSessionKey();
    const publicKey = sessionKey.getPublicKey().toDer();
    const nfidUrl = buildNFIDUrl(new Uint8Array(publicKey));

    console.log('[Auth] Opening NFID browser flow...');

    return new Promise(resolve => {
      // Set timeout to prevent hanging forever
      const timeout = setTimeout(
        () => {
          console.warn('[Auth] Login timeout - user may have cancelled');
          resolve(null);
        },
        5 * 60 * 1000
      ); // 5 minute timeout

      const subscription = Linking.addEventListener('url', async event => {
        clearTimeout(timeout);
        subscription.remove();

        console.log('[Auth] Received callback URL');

        const delegation = parseDelegationFromUrl(event.url);
        if (!delegation) {
          resolve(null);
          return;
        }

        await storeDelegation(delegation);

        const identity = DelegationIdentity.fromDelegation(sessionKey, delegation);
        const principal = identity.getPrincipal().toText();

        const expiryNs = delegation.delegations[0]?.delegation.expiration;
        const expiryMs = expiryNs ? Number(expiryNs / BigInt(1000000)) : Date.now() + 86400000;

        resolve({
          principal,
          delegationExpiry: expiryMs,
        });
      });

      WebBrowser.openBrowserAsync(nfidUrl, {
        showTitle: false,
        enableBarCollapsing: true,
      });
    });
  } catch (error) {
    console.error('[Auth] Native login failed:', error);
    return null;
  }
}

/**
 * Start the login flow.
 * Uses dev mode on web, NFID browser flow on native.
 */
export async function startLogin(email?: string): Promise<AuthResult | null> {
  if (USE_DEV_MODE) {
    if (!email) return null;
    return devModeLogin(email);
  }
  return nativeLogin();
}

/**
 * Check if user has a valid session.
 */
export async function getStoredIdentity(): Promise<DelegationIdentity | null> {
  // Dev mode: no real DelegationIdentity available
  // Use checkExistingSession() instead for dev mode auth checks
  if (USE_DEV_MODE) {
    return null;
  }

  // Native mode: check real delegation
  try {
    const [sessionKey, delegation] = await Promise.all([
      getOrCreateSessionKey(),
      loadStoredDelegation(),
    ]);

    if (!delegation) return null;

    return DelegationIdentity.fromDelegation(sessionKey, delegation);
  } catch (error) {
    console.error('[Auth] Failed to get stored identity:', error);
    return null;
  }
}

/**
 * Check for existing valid session (dev or native).
 */
export async function checkExistingSession(): Promise<AuthResult | null> {
  if (USE_DEV_MODE) {
    return getDevModeAuth();
  }

  // Native: check delegation
  const delegation = await loadStoredDelegation();
  if (!delegation) return null;

  const sessionKey = await getOrCreateSessionKey();
  const identity = DelegationIdentity.fromDelegation(sessionKey, delegation);
  const principal = identity.getPrincipal().toText();

  const expiryNs = delegation.delegations[0]?.delegation.expiration;
  const expiryMs = expiryNs ? Number(expiryNs / BigInt(1000000)) : Date.now() + 86400000;

  return { principal, delegationExpiry: expiryMs };
}

/**
 * Get the current user's principal if authenticated.
 */
export async function getCurrentPrincipal(): Promise<string | null> {
  const session = await checkExistingSession();
  return session?.principal ?? null;
}

/**
 * Clear authentication data (logout).
 */
export async function clearAuth(): Promise<void> {
  await Promise.all([
    storage.deleteItem(SESSION_KEY_STORAGE),
    storage.deleteItem(DELEGATION_STORAGE),
    storage.deleteItem(DEV_AUTH_STORAGE),
  ]);
}

/**
 * Completely reset auth (new identity on next login).
 */
export async function resetAuth(): Promise<void> {
  await Promise.all([
    storage.deleteItem(SESSION_KEY_STORAGE),
    storage.deleteItem(DELEGATION_STORAGE),
    storage.deleteItem(DEV_AUTH_STORAGE),
  ]);
}

/**
 * Get delegation/session expiry time in milliseconds.
 */
export async function getDelegationExpiry(): Promise<number | null> {
  if (USE_DEV_MODE) {
    const devAuth = await getDevModeAuth();
    return devAuth?.delegationExpiry ?? null;
  }

  const delegation = await loadStoredDelegation();
  if (!delegation) return null;

  const expiryNs = delegation.delegations[0]?.delegation.expiration;
  return expiryNs ? Number(expiryNs / BigInt(1000000)) : null;
}

/**
 * Check if running in dev mode.
 */
export function isDevMode(): boolean {
  return USE_DEV_MODE;
}
