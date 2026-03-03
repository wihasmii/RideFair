/**
 * Fare calculation — matches ride_canister logic.
 * Transparent, fixed rates (no surge pricing).
 */

import type { FareBreakdown } from '../types';

const BASE_FARE = 3.0;
const DISTANCE_RATE = 2.5; // per mile
const TIME_RATE = 0.3; // per minute
const TAX_RATE = 0.08;
const PLATFORM_FEE_RATE = 0.1;
const INSURANCE_FIXED = 1.0;
const KM_TO_MILES = 0.621371;

/**
 * Calculate fare from road distance (km) and drive time (seconds).
 * Matches ride_canister.calculateFare.
 */
export function calculateFare(distanceKm: number, durationSec: number): FareBreakdown {
  const distanceMiles = distanceKm * KM_TO_MILES;
  const durationMinutes = durationSec / 60;

  const distanceFare = distanceMiles * DISTANCE_RATE;
  const timeFare = durationMinutes * TIME_RATE;
  const total = BASE_FARE + distanceFare + timeFare;

  const tax = total * TAX_RATE;
  const platformFee = total * PLATFORM_FEE_RATE;
  const driverEarnings = total - tax - INSURANCE_FIXED - platformFee;

  return {
    baseFare: BASE_FARE,
    distanceFare,
    timeFare,
    tax,
    insurance: INSURANCE_FIXED,
    platformFee,
    total,
    driverEarnings,
  };
}
