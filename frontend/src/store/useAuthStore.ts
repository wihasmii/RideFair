/**
 * Authentication Store
 *
 * Manages user authentication state.
 * - Web: Uses dev mode with local identity
 * - Native: Uses NFID browser flow
 */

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

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  principal: string | null;
  delegationExpiry: number | null;

  /** Initialize auth state from stored session */
  initialize: () => Promise<void>;

  /** Start login flow */
  login: () => Promise<boolean>;

  /** Clear auth state (logout) */
  logout: () => Promise<void>;

  /** Update user profile data */
  setUser: (user: User | null) => void;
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
    (set) => ({
      isAuthenticated: false,
      isLoading: false,
      user: null,
      principal: null,
      delegationExpiry: null,

      initialize: async () => {
        set({ isLoading: true });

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

              set({
                isAuthenticated: true,
                principal: session.principal,
                delegationExpiry: session.delegationExpiry,
                isLoading: false,
              });
              return;
            }
          }

          // No valid session
          set({
            isAuthenticated: false,
            principal: null,
            delegationExpiry: null,
            user: null,
            isLoading: false,
          });
        } catch (error) {
          console.error('[Auth Store] Initialization failed:', error);
          set({ isLoading: false });
        }
      },

      login: async () => {
        set({ isLoading: true });

        try {
          const result = await authLogin();

          if (result) {
            // Create a basic user object from the principal
            // Full user profile will be fetched from user_canister later
            const user: User = {
              id: result.principal,
              name: '', // Will be set after fetching from canister
              email: '',
              phone: '',
              role: 'passenger',
              isDriverMode: false,
              createdAt: Date.now(),
            };

            set({
              isAuthenticated: true,
              user,
              principal: result.principal,
              delegationExpiry: result.delegationExpiry,
              isLoading: false,
            });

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
        set({
          isAuthenticated: false,
          user: null,
          principal: null,
          delegationExpiry: null,
        });
      },

      setUser: (user) => set({ user, isAuthenticated: user !== null }),
    }),
    {
      name: 'cabfair-auth',
      getStorage: () => storage,
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        principal: state.principal,
        delegationExpiry: state.delegationExpiry,
      }),
    }
  )
);
