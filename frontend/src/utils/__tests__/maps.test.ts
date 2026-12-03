import { Linking, Platform } from 'react-native';

import { openInMaps } from '../maps';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
  Linking: {
    canOpenURL: jest.fn(async () => true),
    openURL: jest.fn(async () => undefined),
  },
}));

describe('openInMaps', () => {
  beforeEach(() => {
    (Platform as { OS: string }).OS = 'web';
    jest.mocked(Linking.canOpenURL).mockResolvedValue(true);
    jest.mocked(Linking.openURL).mockClear();
  });

  it('nudges the origin when it matches the destination', async () => {
    const ok = await openInMaps(38.9052, -77.0633, { lat: 38.9052, lon: -77.0633 });
    expect(ok).toBe(true);
    const url = jest.mocked(Linking.openURL).mock.calls[0]?.[0] ?? '';
    expect(url).toContain('destination=38.9052,-77.0633');
    expect(url).toContain('origin=38.9063,-77.0633');
    expect(url).not.toContain('origin=38.9052,-77.0633');
  });

  it('keeps a distinct near-pickup origin unchanged', async () => {
    const ok = await openInMaps(38.9052, -77.0633, { lat: 38.9092, lon: -77.0653 });
    expect(ok).toBe(true);
    const url = jest.mocked(Linking.openURL).mock.calls[0]?.[0] ?? '';
    expect(url).toContain('origin=38.9092,-77.0653');
  });
});
