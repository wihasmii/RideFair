import create from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppMode } from '../types';

interface AppModeState {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  toggleMode: () => void;
}

// Zustand 3.x compatible storage adapter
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

export const useAppModeStore = create(
  persist<AppModeState>(
    (set, get) => ({
      mode: 'rider' as AppMode,
      setMode: (mode: AppMode) => set({ mode }),
      toggleMode: () => {
        const current = get().mode;
        const next: AppMode = current === 'rider' ? 'driver' : 'rider';
        set({ mode: next });
      },
    }),
    {
      name: 'cabfair-app-mode',
      getStorage: () => storage,
    }
  )
);

