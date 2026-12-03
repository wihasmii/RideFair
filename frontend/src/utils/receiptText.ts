/**
 * Plain-text receipt formatting for share and copy actions.
 */

import type { FareBreakdown, PaymentRecord, Ride } from '../types';

export function formatLocationLabel(loc: { address?: string; lat: number; lon: number }): string {
  if (loc.address) return loc.address;
  return `${loc.lat.toFixed(4)}, ${loc.lon.toFixed(4)}`;
}

export function formatReceiptDate(ms: number | undefined): string {
  if (ms === undefined) return '—';
  return new Date(ms).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Canonical fare — payment capture record wins, then actual, then estimate. */
export function getReceiptFare(ride: Ride, payment: PaymentRecord | null): FareBreakdown {
  return payment?.fareBreakdown ?? ride.actualFare ?? ride.estimatedFare;
}

export function formatReceiptShareText(ride: Ride, payment: PaymentRecord | null): string {
  const fare = getReceiptFare(ride, payment);
  const lines = [
    'RideFair Ride Receipt',
    '',
    `From: ${formatLocationLabel(ride.pickup)}`,
    `To: ${formatLocationLabel(ride.dropoff)}`,
    `Completed: ${formatReceiptDate(ride.completedAt)}`,
    '',
    `Passenger paid: $${fare.total.toFixed(2)}`,
    `Driver earned: $${fare.driverEarnings.toFixed(2)}`,
    `RideFair fee (10%): $${fare.platformFee.toFixed(2)}`,
    '',
  ];

  if (payment?.status === 'captured' && payment.blockchainProof) {
    lines.push(`Receipt verified: ${payment.blockchainProof}`);
  } else if (payment?.status === 'failed') {
    lines.push('Payment: issue — our team will follow up.');
  }

  lines.push(`Ride ID: ${ride.id}`);
  return lines.join('\n');
}
