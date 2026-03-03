/**
 * Driver Rides Store
 *
 * Polls getMyRides when driver is online. Tracks incoming ride (#matched)
 * and active ride (#driverEnRoute or #inProgress).
 */

import create from 'zustand';

import {
  acceptRide as icpAcceptRide,
  cancelRide as icpCancelRide,
  getMyRides,
} from '../services/icp';
import type { Ride } from '../types';

const POLL_INTERVAL_MS = 2500;

interface DriverRidesState {
  /** Ride in #matched — driver can Accept or Decline */
  incomingRide: Ride | null;

  /** Ride in #driverEnRoute or #inProgress — driver is on the job */
  activeRide: Ride | null;

  isAccepting: boolean;
  isDeclining: boolean;
  error: string | null;

  /** Start polling when driver is online. Call with principal to filter. */
  startPolling: (principal: string) => void;

  /** Stop polling when driver goes offline */
  stopPolling: () => void;

  /** Accept the incoming ride */
  acceptRide: (rideId: string) => Promise<Ride | null>;

  /** Decline the incoming ride (cancels) */
  declineRide: (rideId: string, reason?: string) => Promise<Ride | null>;

  /** Refresh rides manually */
  refreshRides: (principal: string) => Promise<void>;

  clearError: () => void;
  reset: () => void;
}

let pollInterval: ReturnType<typeof setInterval> | null = null;

export const useDriverRidesStore = create<DriverRidesState>((set, get) => ({
  incomingRide: null,
  activeRide: null,
  isAccepting: false,
  isDeclining: false,
  error: null,

  startPolling: (principal: string) => {
    get().stopPolling();
    get().refreshRides(principal);
    pollInterval = setInterval(() => {
      get().refreshRides(principal);
    }, POLL_INTERVAL_MS);
  },

  stopPolling: () => {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
  },

  refreshRides: async (principal: string) => {
    try {
      const rides = await getMyRides();

      const matched = rides.find(r => r.state === 'matched' && r.driverId === principal);
      const active = rides.find(
        r => (r.state === 'driverEnRoute' || r.state === 'inProgress') && r.driverId === principal
      );

      set({
        incomingRide: matched ?? null,
        activeRide: active ?? null,
        error: null,
      });
    } catch {
      // Ignore poll errors — will retry next interval
    }
  },

  acceptRide: async (rideId: string) => {
    set({ isAccepting: true, error: null });

    try {
      const ride = await icpAcceptRide(rideId);
      set({
        incomingRide: null,
        activeRide: ride,
        isAccepting: false,
        error: null,
      });
      return ride;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to accept ride';
      set({ isAccepting: false, error: message });
      return null;
    }
  },

  declineRide: async (rideId: string, reason = 'Driver declined') => {
    set({ isDeclining: true, error: null });

    try {
      const ride = await icpCancelRide(rideId, reason);
      set({
        incomingRide: null,
        isDeclining: false,
        error: null,
      });
      return ride;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to decline';
      set({ isDeclining: false, error: message });
      return null;
    }
  },

  clearError: () => set({ error: null }),
  reset: () =>
    set({
      incomingRide: null,
      activeRide: null,
      isAccepting: false,
      isDeclining: false,
      error: null,
    }),
}));
