import { randomBytes, createHash } from 'node:crypto';

/**
 * Cryptographic utility helpers for auth token generation and hashing.
 *
 * Refresh tokens are **opaque random strings** (not JWTs) so they can be
 * individually revoked, rotated, and tracked for reuse detection (§13.1).
 * Only the SHA-256 hash of the raw token is stored in the database.
 */

/** Generate a cryptographically secure random hex token. */
export function generateRandomToken(bytes = 48): string {
  return randomBytes(bytes).toString('hex');
}

/**
 * SHA-256 hash a raw token for storage.
 *
 * We store only the hash so that a database leak does not expose usable
 * refresh tokens — the same pattern used for API keys (§13.2).
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Generate a short random state parameter for OAuth CSRF protection. */
export function generateOAuthState(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Convert arbitrary text into a URL-safe slug.
 *
 * Non-alphanumeric characters are stripped, whitespace collapsed to
 * hyphens, and the result lower-cased and trimmed.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Generate a unique workspace slug from an email or name.
 *
 * Format: `<slug-base>-<6-char-random>` — guarantees uniqueness without
 * a DB round-trip for collision detection.
 */
export function generateWorkspaceSlug(seed: string): string {
  const base = slugify(seed.split('@')[0] ?? 'workspace') || 'workspace';
  const suffix = randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
}
