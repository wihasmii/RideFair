import { DRIVER_DEMO_LOCATIONS, RIDER_DEMO_LOCATIONS } from '../demoLocation';

function kmBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLatKm = (b.lat - a.lat) * 111;
  const dLonKm = (b.lon - a.lon) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLatKm, dLonKm);
}

describe('demo location presets', () => {
  it('gives riders landmarks and drivers a nearby point for each landmark', () => {
    expect(RIDER_DEMO_LOCATIONS.map(preset => preset.label)).toEqual([
      'Dupont Circle',
      'Arlington Cemetery',
      'Navy Yard',
      'National Mall',
      'Georgetown',
      'Union Station',
    ]);
    expect(DRIVER_DEMO_LOCATIONS.map(preset => preset.label)).toEqual(
      RIDER_DEMO_LOCATIONS.map(preset => `Near ${preset.label}`)
    );
  });

  it('keeps each driver preset close enough to its landmark to match', () => {
    DRIVER_DEMO_LOCATIONS.forEach((driver, index) => {
      const rider = RIDER_DEMO_LOCATIONS[index];
      expect(rider).toBeDefined();
      if (!rider) return;
      const km = kmBetween(rider.coords, driver.coords);
      expect(km).toBeGreaterThan(0.3);
      expect(km).toBeLessThan(0.8);
    });
  });
});
