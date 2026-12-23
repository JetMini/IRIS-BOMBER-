/**
 * Secure Authentication Utilities for IRIS BOMBER.
 * Uses Node.js built-in `crypto.scryptSync` with per-user random salts
 * and HMAC-SHA256 signed session tokens. Passwords are NEVER stored in plain text.
 */
import crypto from 'node:crypto';

const TOKEN_SECRET =
  process.env.IRIS_BOMBER_SECRET || 'iris-bomber-local-dev-secret-change-in-prod';

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
    };
    return parsed.uid ?? null;
  } catch {
    return null;
  }
}

export function validateCredentials(username: string, password: string): string | null {
  const cleanUser = username.trim();
  if (cleanUser.length < 3 || cleanUser.length > 20) {
    return 'Username must be between 3 and 20 characters.';
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanUser)) {
    return 'Username can only contain letters, numbers, underscores, and hyphens.';
  }
  if (password.length < 6 || password.length > 72) {
    return 'Password must be between 6 and 72 characters.';
  }
  return null;
}
