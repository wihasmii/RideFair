/**
 * Completed ride history for rider and driver modes.
 */

import { getMyRides, getPaymentByRideId } from './icp';
import type { PaymentStatus, Ride } from '../types';

export interface RideHistoryItem {
  ride: Ride;
  paymentStatus?: PaymentStatus;
}

function historySortKey(ride: Ride): number {
  return ride.completedAt ?? ride.requestedAt;
}

/**
 * Fetch rides the caller participated in, filtered to completed (receipt-ready).
 * Payment status is loaded in parallel for list badges.
 */
export async function fetchCompletedRideHistory(): Promise<RideHistoryItem[]> {
  const rides = await getMyRides();
  const completed = rides
    .filter(r => r.state === 'completed')
    .sort((a, b) => historySortKey(b) - historySortKey(a));

  return Promise.all(
    completed.map(async ride => {
      try {
        const payment = await getPaymentByRideId(ride.id);
        return {
          ride,
          paymentStatus: payment?.status,
        };
      } catch {
        return { ride };
      }
    })
  );
}

export function getRideFareTotal(ride: Ride): number {
  return ride.actualFare?.total ?? ride.estimatedFare.total;
}

export function formatRouteLabel(ride: Ride): string {
  const pickup = ride.pickup.address || 'Pickup';
  const dropoff = ride.dropoff.address || 'Dropoff';
  const short = (s: string): string => (s.length > 28 ? `${s.slice(0, 25)}...` : s);
  return `${short(pickup)} → ${short(dropoff)}`;
}

export function paymentStatusLabel(status: PaymentStatus | undefined): string {
  switch (status) {
    case 'captured':
      return 'Receipt verified';
    case 'failed':
      return 'Payment issue';
    case 'authorized':
      return 'Authorized';
    case 'released':
      return 'Released';
    default:
      return 'Completed';
  }
}
