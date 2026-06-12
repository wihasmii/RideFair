/**
 * Payment service — mock authorization UX before matching (closed beta).
 * Real Stripe rail will use the same authorizePayment canister API.
 */

import { authorizePayment as icpAuthorizePayment } from './icp';
import type { FareBreakdown, PaymentRecord } from '../types';

const MOCK_AUTH_DELAY_MS = 1500;

/**
 * Simulate payment method confirmation, then place an on-chain hold (20% buffer).
 */
export async function authorizeMockPayment(
  rideId: string,
  estimatedFare: FareBreakdown
): Promise<PaymentRecord> {
  await new Promise<void>(resolve => {
    setTimeout(resolve, MOCK_AUTH_DELAY_MS);
  });
  return icpAuthorizePayment(rideId, estimatedFare, 'mock');
}
