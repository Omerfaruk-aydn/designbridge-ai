import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';

import { buildApp } from '../src/app.js';
import { API_BASE_PATH } from '@designbridge/shared-types';

/**
 * Health endpoint tests.
 *
 * These intentionally avoid a live database so they can run in CI without
 * Docker. The Prisma `$queryRaw` probe in the health route will fail
 * (no DATABASE_URL / unreachable DB) and the route should report
 * `degraded` + 503 rather than crashing — that contract is what we assert.
 */
describe('GET /v1/health', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds with the standard health envelope shape', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `${API_BASE_PATH}/health`,
    });

    // Without a reachable DB the route returns 503 (degraded). With a DB it
    // returns 200 (ok). Either is valid depending on environment; we assert
    // the envelope, not the status, here.
    expect([200, 503]).toContain(response.statusCode);

    const body = response.json();
    expect(body).toMatchObject({
      service: 'designbridge-api',
      dependencies: expect.objectContaining({
        database: expect.stringMatching(/^(connected|disconnected)$/),
      }),
    });
    expect(typeof body.version).toBe('string');
    expect(typeof body.timestamp).toBe('string');
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(['ok', 'degraded', 'down']).toContain(body.status);
  });

  it('returns 503 and a valid ISO timestamp when degraded', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `${API_BASE_PATH}/health`,
    });

    const body = response.json();

    if (response.statusCode === 503) {
      expect(body.status).toBe('degraded');
      expect(body.dependencies.database).toBe('disconnected');
    } else {
      expect(body.status).toBe('ok');
      expect(body.dependencies.database).toBe('connected');
    }

    // Timestamp must be parseable as a date.
    expect(new Date(body.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('does not require authentication', async () => {
    // No Authorization header sent; route is public — should not 401.
    const response = await app.inject({
      method: 'GET',
      url: `${API_BASE_PATH}/health`,
    });
    expect(response.statusCode).not.toBe(401);
  });
});

describe('404 handling', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the ApiErrorResponse envelope for unknown routes', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `${API_BASE_PATH}/does-not-exist`,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });
});
