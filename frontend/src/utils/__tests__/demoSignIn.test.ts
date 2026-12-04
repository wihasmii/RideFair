import { normalizeSignInEmail, seedFromEmail } from '../demoSignIn';

describe('normalizeSignInEmail', () => {
  it('accepts a normal address and ignores capitalization and surrounding spaces', () => {
    expect(normalizeSignInEmail('  Rider@Example.com ')).toBe('rider@example.com');
  });

  it('rejects an address without a domain', () => {
    expect(normalizeSignInEmail('rider')).toBeNull();
    expect(normalizeSignInEmail('rider@localhost')).toBeNull();
  });
});

describe('seedFromEmail', () => {
  it('returns the same 32-byte seed for the same address', async () => {
    const first = await seedFromEmail('rider@example.com');
    const second = await seedFromEmail('RIDER@example.com');

    expect(first).toHaveLength(32);
    expect(Array.from(first)).toEqual(Array.from(second));
  });

  it('returns a different seed for a different address', async () => {
    const rider = await seedFromEmail('rider@example.com');
    const driver = await seedFromEmail('driver@example.com');

    expect(Array.from(rider)).not.toEqual(Array.from(driver));
  });
});
