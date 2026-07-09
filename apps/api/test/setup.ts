/**
 * Vitest global setup.
 *
 * Runs before test files load, so that modules which validate
 * `process.env` at import time (see src/config/env.ts) succeed in CI
 * without a real database or production secrets. The health route's DB
 * probe will simply fail at runtime and report `degraded`, which the
 * tests assert correctly.
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';

if (!process.env.DATABASE_URL) {
  // Use the Docker compose database for integration tests.
  // Falls back to an unreachable URL if Docker is not running — the
  // health tests accept both ok/degraded, and integration tests use
  // describe.skipIf to skip gracefully when the DB is unreachable.
  process.env.DATABASE_URL =
    'postgresql://designbridge:designbridge@localhost:5432/designbridge?schema=public';
}

// --- Auth secrets (required by env.ts since Sprint 1) ---
if (!process.env.JWT_ACCESS_SECRET) {
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters!!';
}
if (!process.env.JWT_REFRESH_SECRET) {
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters!!';
}
if (!process.env.TOKEN_ENCRYPTION_KEY) {
  // 32 bytes (0x00..0x1F) base64-encoded — valid AES-256 key for tests.
  process.env.TOKEN_ENCRYPTION_KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';
}

// --- Figma OAuth (needed by figma.service.ts tests & future integration) ---
if (!process.env.FIGMA_OAUTH_CLIENT_ID) {
  process.env.FIGMA_OAUTH_CLIENT_ID = 'test-figma-client-id';
}
if (!process.env.FIGMA_OAUTH_CLIENT_SECRET) {
  process.env.FIGMA_OAUTH_CLIENT_SECRET = 'test-figma-client-secret';
}

// --- Storage / Queue (Sprint 3) ---
// No S3 config → tests use LocalStorage (filesystem).
// NODE_ENV=test → tests use InMemoryQueue (no Redis).
if (!process.env.REDIS_URL) {
  process.env.REDIS_URL = 'redis://localhost:6379';
}
