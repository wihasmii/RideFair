import { calculateFare } from '../fare';

/** Mirrors ride_canister KM_TO_MILES — used to build test inputs from mile/min examples. */
const KM_TO_MILES = 0.621371;

function milesToKm(miles: number): number {
  return miles / KM_TO_MILES;
}

describe('calculateFare', () => {
  it('calculates fare for a typical ride (~4.2 mi, 18 min)', () => {
    const result = calculateFare(milesToKm(4.2), 18 * 60);

    // Base $3 + distance $10.50 + time $5.40 = $18.90
    expect(result.baseFare).toBe(3);
    expect(result.insurance).toBe(1);
    expect(result.total).toBeCloseTo(18.9, 2);
    expect(result.tax).toBeCloseTo(1.512, 2);
    expect(result.platformFee).toBeCloseTo(1.89, 2);
    expect(result.driverEarnings).toBeCloseTo(14.498, 2);
  });

  it('returns base fare only when distance and duration are zero', () => {
    const result = calculateFare(0, 0);

    expect(result.total).toBe(3);
    expect(result.distanceFare).toBe(0);
    expect(result.timeFare).toBe(0);
    expect(result.tax).toBeCloseTo(0.24, 2);
    expect(result.platformFee).toBeCloseTo(0.3, 2);
    expect(result.driverEarnings).toBeCloseTo(1.46, 2);
  });

  it('handles a short trip (under 1 mile)', () => {
    const result = calculateFare(milesToKm(0.5), 2 * 60);

    // $3 + $1.25 distance + $0.60 time = $4.85
    expect(result.total).toBeCloseTo(4.85, 2);
    expect(result.driverEarnings).toBeGreaterThan(0);
  });

  it('handles a long trip (30+ miles)', () => {
    const result = calculateFare(milesToKm(32), 55 * 60);

    expect(result.total).toBeGreaterThan(80);
    expect(result.driverEarnings).toBeGreaterThan(result.platformFee);
  });

  it('keeps breakdown components consistent with canister formulas', () => {
    const result = calculateFare(12.5, 25 * 60);

    const subtotal = result.baseFare + result.distanceFare + result.timeFare;
    expect(result.total).toBeCloseTo(subtotal, 6);
    expect(result.tax).toBeCloseTo(result.total * 0.08, 6);
    expect(result.platformFee).toBeCloseTo(result.total * 0.1, 6);
    expect(result.driverEarnings).toBeCloseTo(
      result.total - result.tax - result.insurance - result.platformFee,
      6
    );
  });

  it('gives drivers a higher share than typical industry take (~35–60%)', () => {
    const result = calculateFare(milesToKm(4.2), 18 * 60);
    const driverPct = (result.driverEarnings / result.total) * 100;

    expect(driverPct).toBeGreaterThan(60);
    expect(driverPct).toBeLessThan(85);
  });
});
