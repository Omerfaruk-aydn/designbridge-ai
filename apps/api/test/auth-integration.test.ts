import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';

import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { API_BASE_PATH } from '@designbridge/shared-types';

/**
 * Integration tests for auth endpoints (§9.1).
 *
 * These require a running PostgreSQL database. If the DB is unreachable,
 * the entire suite is skipped gracefully via `describe.skipIf`.
 */

// Check DB availability at module load time (top-level await in ESM).
let dbAvailable = false;
try {
  await prisma.$queryRaw`SELECT 1`;
  dbAvailable = true;
} catch {
  dbAvailable = false;
}

/** Unique email generator to avoid collisions between parallel test runs. */
let emailCounter = 0;
function testEmail(): string {
  emailCounter += 1;
  return `test+user${Date.now()}_${emailCounter}@example.com`;
}

async function cleanupTestData(): Promise<void> {
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'test+' } },
  });
}

const AUTH = `${API_BASE_PATH}/auth`;

describe.skipIf(!dbAvailable)('POST /v1/auth/register', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanupTestData();
  });

  it('registers a new user with valid credentials', async () => {
    const email = testEmail();
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email, password: 'SecurePass123', fullName: 'Test User' },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.userId).toBeDefined();
    expect(typeof body.userId).toBe('string');
    expect(body.message).toContain('email');
  });

  it('rejects duplicate email with 409', async () => {
    const email = testEmail();
    // First registration succeeds
    await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email, password: 'SecurePass123', fullName: 'Test User' },
    });
    // Second registration with same email fails
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email, password: 'AnotherPass456', fullName: 'Another User' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('CONFLICT');
  });

  it('rejects invalid email with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email: 'not-an-email', password: 'SecurePass123', fullName: 'Test' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('BAD_REQUEST');
  });

  it('rejects weak password with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email: testEmail(), password: 'short', fullName: 'Test' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('BAD_REQUEST');
  });
});

describe.skipIf(!dbAvailable)('POST /v1/auth/login', () => {
  let app: FastifyInstance;
  let registeredEmail: string;
  const registeredPassword = 'SecurePass123';

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    registeredEmail = testEmail();
    await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email: registeredEmail, password: registeredPassword, fullName: 'Test User' },
    });
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('logs in with valid credentials and returns tokens', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/login`,
      payload: { email: registeredEmail, password: registeredPassword },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(typeof body.accessToken).toBe('string');
    expect(typeof body.refreshToken).toBe('string');
    expect(body.user.email).toBe(registeredEmail);
  });

  it('rejects wrong password with 401', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/login`,
      payload: { email: registeredEmail, password: 'WrongPassword99' },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');
  });

  it('rejects non-existent user with 401', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/login`,
      payload: { email: 'nonexistent@example.com', password: 'SomePassword1' },
    });

    expect(response.statusCode).toBe(401);
    // Must not reveal that the email doesn't exist
    expect(response.json().error.message).not.toContain('not found');
  });
});

describe.skipIf(!dbAvailable)('POST /v1/auth/refresh', () => {
  let app: FastifyInstance;
  let refreshToken: string;
  const password = 'SecurePass123';

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    const email = testEmail();
    await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email, password, fullName: 'Refresh Test' },
    });
    const loginResponse = await app.inject({
      method: 'POST',
      url: `${AUTH}/login`,
      payload: { email, password },
    });
    refreshToken = loginResponse.json().refreshToken;
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('rotates a valid refresh token', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/refresh`,
      payload: { refreshToken },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(typeof body.accessToken).toBe('string');
    expect(typeof body.refreshToken).toBe('string');
    // The new refresh token must be different from the old one
    expect(body.refreshToken).not.toBe(refreshToken);
  });

  it('detects reuse of a rotated (revoked) token', async () => {
    // The token from beforeAll was already rotated in the previous test.
    // Using it again should trigger reuse detection.
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/refresh`,
      payload: { refreshToken },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.message).toContain('reuse');
  });

  it('rejects an invalid refresh token', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `${AUTH}/refresh`,
      payload: { refreshToken: 'totally-invalid-token' },
    });

    expect(response.statusCode).toBe(401);
  });
});

describe.skipIf(!dbAvailable)('Auth middleware & OAuth routes', () => {
  let app: FastifyInstance;
  let accessToken: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    const email = testEmail();
    await app.inject({
      method: 'POST',
      url: `${AUTH}/register`,
      payload: { email, password: 'SecurePass123', fullName: 'OAuth Test' },
    });
    const loginResponse = await app.inject({
      method: 'POST',
      url: `${AUTH}/login`,
      payload: { email, password: 'SecurePass123' },
    });
    accessToken = loginResponse.json().accessToken;
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('rejects Figma OAuth init without auth (401)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `${AUTH}/oauth/figma`,
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');
  });

  it('accepts Figma OAuth init with valid token (302)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `${AUTH}/oauth/figma`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    // 400 if Figma OAuth is not configured, 302 if it is.
    // Both prove the auth middleware passed (didn't return 401).
    expect(response.statusCode).not.toBe(401);
  });

  it('rejects protected route with expired token', async () => {
    const { default: jwt } = await import('jsonwebtoken');
    const expired = jwt.sign(
      { userId: 'x', email: 'x@x.com', type: 'access' },
      process.env.JWT_ACCESS_SECRET!,
      { expiresIn: '-1s' },
    );

    const response = await app.inject({
      method: 'GET',
      url: `${AUTH}/oauth/figma`,
      headers: { authorization: `Bearer ${expired}` },
    });

    expect(response.statusCode).toBe(401);
  });
});
