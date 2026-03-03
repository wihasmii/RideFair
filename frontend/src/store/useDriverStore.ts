/**
 * Driver Store
 *
 * Holds driver profile and online status from driver_canister.
 * Not persisted — resets when app restarts or on logout.
 */

import create from 'zustand';

import type { DriverProfile, Vehicle } from '../types';
import {
  createDriverProfile as icpCreateDriverProfile,
  fetchDriverProfile as icpFetchDriverProfile,
  setDriverOnlineStatus,
  updateRole,
} from '../services/icp';

interface DriverState {
  driverProfile: DriverProfile | null;
  isLoading: boolean;
  error: string | null;

  /** Fetch driver profile from canister. Sets null if no profile exists. */
  fetchDriverProfile: () => Promise<void>;

  /** Apply to drive: update role to both, create profile (auto-approved). */
  applyToDrive: (vehicle: Vehicle) => Promise<void>;

  /** Set online/offline status. Updates driverProfile on success. */
  setOnlineStatus: (isOnline: boolean) => Promise<void>;

  /** Clear store (e.g. on logout) */
  reset: () => void;
}

export const useDriverStore = create<DriverState>(set => ({
  driverProfile: null,
  isLoading: false,
  error: null,

  fetchDriverProfile: async () => {
    set({ isLoading: true, error: null });

    try {
      const profile = await icpFetchDriverProfile();
      set({ driverProfile: profile, isLoading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load driver profile';
      set({ driverProfile: null, isLoading: false, error: message });
    }
  },

  applyToDrive: async (vehicle: Vehicle) => {
    set({ isLoading: true, error: null });

    try {
      await updateRole('both');
      const profile = await icpCreateDriverProfile({
        ...vehicle,
        photoUrls: vehicle.photoUrls ?? [],
      });
      set({ driverProfile: profile, isLoading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to apply to drive';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  setOnlineStatus: async (isOnline: boolean) => {
    set({ isLoading: true, error: null });

    try {
      const profile = await setDriverOnlineStatus(isOnline);
      set({ driverProfile: profile, isLoading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update status';
      set({ isLoading: false, error: message });
    }
  },

  reset: () => {
    set({ driverProfile: null, isLoading: false, error: null });
  },
}));
