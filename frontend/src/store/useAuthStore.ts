/**
 * Authentication Store
 *
 * Manages user authentication state and canister profile sync.
 * - Web: Uses dev mode with local identity
 * - Native: Uses NFID browser flow
 *
 * After authentication, fetches/creates user profile from user_canister.
 */

import { Platform } from 'react-native';
import create from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { User } from '../types';
import {
  startLogin as authLogin,
  checkExistingSession,
  clearAuth,
  isDevMode,
} from '../services/auth';
import { fetchUser as icpFetchUser, createUser as icpCreateUser } from '../services/icp';
import { useAppModeStore } from './useAppModeStore';
import { useDriverRidesStore } from './useDriverRidesStore';
import { useDriverStore } from './useDriverStore';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  principal: string | null;
  delegationExpiry: number | null;

  /** True if user is authenticated but hasn't completed profile setup */
  needsOnboarding: boolean;

  /** True after profile creation until the driver application step finishes */
  needsDriverApplication: boolean;

  /** Email used for the current web demo session, when there is one */
  signInEmail: string | null;

  /** Initialize auth state from stored session */
  initialize: () => Promise<void>;

  /** Start login flow. Web demo requires an email; native uses the browser flow. */
  login: (_email?: string) => Promise<boolean>;

  /** Clear auth state (logout) */
  logout: () => Promise<void>;

  /** Update user profile data */
  setUser: (_u: User | null) => void;

  /** Complete onboarding by creating user profile on canister */
  completeOnboarding: (_name: string, _email: string, _phone: string) => Promise<boolean>;

  /** Mark the linear driver-application step as done */
  completeDriverApplication: () => void;

  /** Refresh user data from canister */
  refreshUser: () => Promise<void>;
}

const storage = {
  getItem: async (name: string): Promise<string | null> => {
    return await AsyncStorage.getItem(name);
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await AsyncStorage.setItem(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    await AsyncStorage.removeItem(name);
  },
};

export const useAuthStore = create(
  persist<AuthState>(
    (set, get) => ({
      isAuthenticated: false,
      isLoading: true, // Start as loading until initialize() completes
      user: null,
      principal: null,
      delegationExpiry: null,
      needsOnboarding: false,
      needsDriverApplication: false,
      signInEmail: null,

      initialize: async () => {
        // Reset to loading state - don't trust persisted isAuthenticated
        set({
          isLoading: true,
          isAuthenticated: false,
          needsOnboarding: false,
          needsDriverApplication: false,
          signInEmail: null,
        });

        try {
          // Check for existing valid session (works for both dev and native mode)
          const session = await checkExistingSession();

          if (session) {
            // Check if session is still valid (with 5 min buffer)
            const isValid = session.delegationExpiry > Date.now() + 300000;

            if (isValid) {
              if (isDevMode()) {
                console.log('[Auth Store] Restored dev session:', session.principal);
              }

              // Try to fetch user from canister before exposing authenticated state.
              // Batching isAuthenticated + isLoading in one set() prevents the UI
              // from briefly flashing the home screen before the fetch completes.
              try {
                const canisterUser = await icpFetchUser();

                if (canisterUser) {
                  console.log('[Auth Store] User profile loaded from canister');
                  useAppModeStore.getState().setMode('rider');
                  set({
                    isAuthenticated: true,
                    user: canisterUser,
                    principal: session.principal,
                    delegationExpiry: session.delegationExpiry,
                    needsOnboarding: false,
                    signInEmail: session.email ?? null,
                    isLoading: false,
                  });
                } else {
                  // User authenticated but no profile yet
                  console.log('[Auth Store] No user profile - needs onboarding');
                  set({
                    isAuthenticated: true,
                    user: null,
                    principal: session.principal,
                    delegationExpiry: session.delegationExpiry,
                    needsOnboarding: true,
                    signInEmail: session.email ?? null,
                    isLoading: false,
                  });
                }
              } catch (error) {
                // Canister call failed (e.g. CORS on web, replica down)
                console.warn('[Auth Store] Failed to fetch user from canister:', error);
                if (Platform.OS === 'web') {
                  // On web, CORS typically blocks local replica. Don't auto-auth
                  // — user must explicitly sign in. Clear stale session.
                  await clearAuth();
                  set({
                    isAuthenticated: false,
                    principal: null,
                    delegationExpiry: null,
                    user: null,
                    needsOnboarding: false,
                    signInEmail: null,
                    isLoading: false,
                  });
                } else {
                  // Native: assume temporary canister unavailability, allow in with cached data
                  const { user } = get();
                  set({
                    isAuthenticated: true,
                    principal: session.principal,
                    delegationExpiry: session.delegationExpiry,
                    needsOnboarding: !user,
                    signInEmail: session.email ?? null,
                    isLoading: false,
                  });
                }
              }
              return;
            }
          }

          // No valid session
          set({
            isAuthenticated: false,
            principal: null,
            delegationExpiry: null,
            user: null,
            needsOnboarding: false,
            signInEmail: null,
            isLoading: false,
          });
        } catch (error) {
          console.error('[Auth Store] Initialization failed:', error);
          set({ isLoading: false });
        }
      },

      login: async (email?: string) => {
        set({ isLoading: true });

        try {
          const result = await authLogin(email);

          if (result) {
            // Store principal but don't set isAuthenticated yet
            // Wait until we know if user needs onboarding
            const principal = result.principal;
            const delegationExpiry = result.delegationExpiry;
            const signInEmail = result.email ?? null;

            // Fetch user profile from canister
            try {
              const canisterUser = await icpFetchUser();

              if (canisterUser) {
                // Existing user - fully authenticated
                console.log('[Auth Store] Existing user found on canister');
                useAppModeStore.getState().setMode('rider');
                set({
                  isAuthenticated: true,
                  user: canisterUser,
                  principal,
                  delegationExpiry,
                  signInEmail,
                  needsOnboarding: false,
                  isLoading: false,
                });
              } else {
                // New user - authenticated but needs onboarding
                console.log('[Auth Store] New user - needs onboarding');
                set({
                  isAuthenticated: true,
                  user: null,
                  principal,
                  delegationExpiry,
                  signInEmail,
                  needsOnboarding: true,
                  isLoading: false,
                });
              }
            } catch (error) {
              console.error('[Auth Store] Failed to fetch user:', error);
              // Assume new user if canister unreachable
              set({
                isAuthenticated: true,
                principal,
                delegationExpiry,
                signInEmail,
                needsOnboarding: true,
                isLoading: false,
              });
            }

            return true;
          }

          set({ isLoading: false });
          return false;
        } catch (error) {
          console.error('[Auth Store] Login failed:', error);
          set({ isLoading: false });
          return false;
        }
      },

      logout: async () => {
        await clearAuth();
        useDriverRidesStore.getState().reset();
        useDriverStore.getState().reset();
        set({
          isAuthenticated: false,
          user: null,
          principal: null,
          delegationExpiry: null,
          needsOnboarding: false,
          needsDriverApplication: false,
          signInEmail: null,
        });
      },

      setUser: user => set({ user }),

      completeOnboarding: async (name: string, email: string, phone: string) => {
        set({ isLoading: true });

        try {
          // Create user on canister (default to passenger role)
          const newUser = await icpCreateUser('passenger', name, phone, email);

          console.log('[Auth Store] User profile created on canister');
          set({
            user: newUser,
            needsOnboarding: false,
            needsDriverApplication: true,
            isLoading: false,
          });

          return true;
        } catch (error) {
          console.error('[Auth Store] Onboarding failed:', error);
          set({ isLoading: false });
          return false;
        }
      },

      completeDriverApplication: () => {
        useAppModeStore.getState().setMode('rider');
        set({ needsDriverApplication: false });
      },

      refreshUser: async () => {
        const { isAuthenticated } = get();
        if (!isAuthenticated) return;

        try {
          const canisterUser = await icpFetchUser();
          if (canisterUser) {
            set({ user: canisterUser });
          }
        } catch (error) {
          console.error('[Auth Store] Failed to refresh user:', error);
        }
      },
    }),
    {
      name: 'ridefair-auth',
      getStorage: () => storage,
      // Don't persist needsOnboarding - it should be recalculated on each session
      // by checking if the user exists on the canister
      partialize: state => ({
        user: state.user,
        principal: state.principal,
        delegationExpiry: state.delegationExpiry,
      }),
    }
  )
);
