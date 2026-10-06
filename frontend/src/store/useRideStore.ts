/**
 * Ride Store
 *
 * Holds pickup, dropoff, fare estimate for the request flow, and the active
 * ride after requestRide succeeds. Not persisted — resets when app restarts.
 */

import create from 'zustand';

import { getDirections } from '../services/mapbox';
import {
  cancelRide as icpCancelRide,
  getRide,
  requestRide as icpRequestRide,
} from '../services/icp';
import { authorizeMockPayment } from '../services/payment';
import type { FareBreakdown, Ride } from '../types';

export type RideRequestPhase = 'idle' | 'routing' | 'creating' | 'payment';

export interface LocationWithAddress {
  lat: number;
  lon: number;
  address: string;
}

interface RideStoreState {
  // Request form data
  pickup: LocationWithAddress | null;
  dropoff: LocationWithAddress | null;
  estimatedFare: FareBreakdown | null;

  // Active ride (after requestRide succeeds)
  activeRide: Ride | null;
  isRequesting: boolean;
  requestPhase: RideRequestPhase;
  error: string | null;

  // Request form actions
  setPickup: (loc: LocationWithAddress | null) => void;
  setDropoff: (loc: LocationWithAddress | null) => void;
  setEstimatedFare: (fare: FareBreakdown | null) => void;
  clearRideRequest: () => void;

  // Active ride actions
  requestRide: () => Promise<Ride | null>;
  refreshRide: (rideId?: string) => Promise<void>;
  cancelRide: (rideId: string, reason: string) => Promise<Ride | null>;
  clearActiveRide: () => void;
}

export const useRideStore = create<RideStoreState>((set, get) => ({
  pickup: null,
  dropoff: null,
  estimatedFare: null,
  activeRide: null,
  isRequesting: false,
  requestPhase: 'idle',
  error: null,

  setPickup: loc => set({ pickup: loc }),
  setDropoff: loc => set({ dropoff: loc }),
  setEstimatedFare: fare => set({ estimatedFare: fare }),
  clearRideRequest: () => set({ pickup: null, dropoff: null, estimatedFare: null }),

  requestRide: async () => {
    const { pickup, dropoff } = get();
    if (!pickup || !dropoff) {
      set({ error: 'Missing pickup or dropoff', isRequesting: false });
      return null;
    }

    set({ isRequesting: true, error: null, requestPhase: 'routing' });

    try {
      const dir = await getDirections(
        { lat: pickup.lat, lon: pickup.lon },
        { lat: dropoff.lat, lon: dropoff.lon }
      );
      if (!dir) {
        set({
          error: 'Unable to get route',
          isRequesting: false,
          requestPhase: 'idle',
        });
        return null;
      }

      set({ requestPhase: 'creating' });

      const ride = await icpRequestRide(
        { lat: pickup.lat, lon: pickup.lon },
        { lat: dropoff.lat, lon: dropoff.lon },
        dir.distanceKm,
        dir.durationSec
      );

      set({ activeRide: ride, error: null, requestPhase: 'payment' });

      // Authorize payment hold before matching (20% buffer on canister).
      try {
        await authorizeMockPayment(ride.id, ride.estimatedFare);
      } catch (authErr) {
        await icpCancelRide(ride.id, 'Payment authorization failed');
        const message = authErr instanceof Error ? authErr.message : 'Payment authorization failed';
        set({
          activeRide: null,
          isRequesting: false,
          requestPhase: 'idle',
          error: message,
        });
        return null;
      }

      // Matching runs on WaitingScreen so user sees "Finding a driver..." immediately.
      set({ isRequesting: false, requestPhase: 'idle', error: null });
      return ride;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to request ride';
      set({
        error: message,
        isRequesting: false,
        requestPhase: 'idle',
      });
      return null;
    }
  },

  refreshRide: async (rideId?: string) => {
    const id = rideId ?? get().activeRide?.id;
    if (!id) return;

    try {
      const ride = await getRide(id);
      if (ride) {
        set({ activeRide: ride });
      }
    } catch {
      // Ignore refresh errors — caller can retry
    }
  },

  cancelRide: async (rideId: string, reason: string) => {
    try {
      const ride = await icpCancelRide(rideId, reason);
      set({ activeRide: ride });
      return ride;
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to cancel ride',
      });
      return null;
    }
  },

  clearActiveRide: () => set({ activeRide: null, error: null }),
}));
