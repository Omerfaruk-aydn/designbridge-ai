import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { env } from '../config/env.js';

/**
 * AES-256-GCM token encryption service (§13.3).
 *
 * Figma and GitHub OAuth access/refresh tokens are encrypted at the
 * application layer before being written to the database. The format
 * stored is `iv:authTag:ciphertext` — all base64-encoded, colon-separated.
 *
 * The encryption key (`TOKEN_ENCRYPTION_KEY`) is a 32-byte secret,
 * base64-encoded, sourced from the environment. In production it should
 * live in a Secrets Manager (§13.3), never in the codebase.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV — recommended for GCM

/** Lazily-decoded key (decoded once on first use, then cached). */
let cachedKey: Buffer | null = null;

function getKey(): Buffer {
  if (cachedKey) return cachedKey;

  const key = Buffer.from(env.TOKEN_ENCRYPTION_KEY, 'base64');
  if (key.length !== 32) {
    throw new Error(
      `TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes (got ${key.length}). ` +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"",
    );
  }
  cachedKey = key;
  return key;
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 *
 * @returns A self-contained string `iv:authTag:ciphertext` (all base64).
 */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString('base64'), authTag.toString('base64'), ciphertext.toString('base64')].join(
    ':',
  );
}

/**
 * Decrypt a string produced by {@link encrypt}.
 *
 * Throws if the auth tag does not verify (tamper detection) or if the
 * format is malformed.
 */
export function decrypt(encrypted: string): string {
  const parts = encrypted.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted token format — expected iv:authTag:ciphertext');
  }

  const [ivB64, authTagB64, ciphertextB64] = parts as [string, string, string];
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');
  const ciphertext = Buffer.from(ciphertextB64, 'base64');

  const decipher = createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
