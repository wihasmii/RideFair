/**
 * Web demo sign-in is an email, not a saved device identity.
 * The same address always maps to the same account. A different address is a different account.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeSignInEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) return null;
  return normalized;
}

export async function seedFromEmail(email: string): Promise<Uint8Array> {
  const normalized = normalizeSignInEmail(email);
  if (!normalized) {
    throw new Error('Invalid email');
  }
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`ridefair-demo:${normalized}`)
  );
  return new Uint8Array(digest);
}
