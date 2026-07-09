import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';

import { encrypt, decrypt } from '../src/services/token-encryption.js';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
} from '../src/services/auth.service.js';
import {
  generateRandomToken,
  hashToken,
  generateOAuthState,
  slugify,
  generateWorkspaceSlug,
} from '../src/utils/crypto.util.js';
import { env } from '../src/config/env.js';

/**
 * Unit tests for auth-related utilities — no database required.
 *
 * These run in CI without Docker and validate the cryptographic
 * primitives that the integration tests build upon.
 */
describe('Token encryption (AES-256-GCM)', () => {
  it('encrypts and decrypts a string roundtrip', () => {
    const plaintext = 'figma-access-token-12345';
    const encrypted = encrypt(plaintext);
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.split(':')).toHaveLength(3); // iv:tag:ciphertext
    expect(decrypt(encrypted)).toBe(plaintext);
  });

  it('produces different ciphertexts for the same plaintext (random IV)', () => {
    const plaintext = 'same-secret';
    expect(encrypt(plaintext)).not.toBe(encrypt(plaintext));
  });

  it('throws on tampered ciphertext', () => {
    const encrypted = encrypt('secret');
    const parts = encrypted.split(':') as [string, string, string];
    // Flip a byte in the ciphertext
    const tampered = `${parts[0]}:${parts[1]}:${parts[2].slice(0, -2)}XX`;
    expect(() => decrypt(tampered)).toThrow();
  });
});

describe('Password hashing (bcrypt)', () => {
  it('hashes a password and verifies it', async () => {
    const password = 'MySecurePass123';
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(50);
    expect(await verifyPassword(password, hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('CorrectPass123');
    expect(await verifyPassword('WrongPass456', hash)).toBe(false);
  });
});

describe('Access token (JWT)', () => {
  it('signs and verifies a token with the correct payload', () => {
    const user = { id: 'user-123', email: 'test@example.com' };
    const token = signAccessToken(user);
    const payload = verifyAccessToken(token);
    expect(payload.userId).toBe(user.id);
    expect(payload.email).toBe(user.email);
    expect(payload.type).toBe('access');
  });

  it('rejects a token signed with a different secret', () => {
    const token = jwt.sign(
      { userId: 'x', email: 'x@x.com', type: 'access' },
      'wrong-secret-at-least-32-characters-long',
      { expiresIn: '15m' },
    );
    expect(() => verifyAccessToken(token)).toThrow();
  });

  it('rejects an expired token', () => {
    const token = jwt.sign(
      { userId: 'x', email: 'x@x.com', type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '-1s' }, // already expired
    );
    expect(() => verifyAccessToken(token)).toThrow();
  });
});

describe('Crypto utilities', () => {
  it('generateRandomToken produces unique hex strings', () => {
    const a = generateRandomToken();
    const b = generateRandomToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[0-9a-f]+$/);
    expect(a.length).toBe(96); // 48 bytes = 96 hex chars
  });

  it('hashToken is deterministic and collision-resistant', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });

  it('generateOAuthState produces unique base64url strings', () => {
    const a = generateOAuthState();
    const b = generateOAuthState();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });

  it('slugify converts text to URL-safe slugs', () => {
    expect(slugify('Hello World!')).toBe('hello-world');
    expect(slugify('  Foo & Bar  ')).toBe('foo-bar');
    expect(slugify('Tëst Nämé')).toBe('tst-nm');
  });

  it('generateWorkspaceSlug includes a random suffix', () => {
    const slug = generateWorkspaceSlug('user@example.com');
    expect(slug).toMatch(/^user-[0-9a-f]{6}$/);
  });
});
