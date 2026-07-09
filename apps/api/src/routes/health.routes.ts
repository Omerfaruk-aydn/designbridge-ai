import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import type { HealthResponse, HealthStatus } from '@designbridge/shared-types';

import { APP_VERSION, SERVICE_NAME } from '../config/env.js';
import { prisma } from '../db/prisma.js';

/**
 * Liveness/readiness probe route.
 *
 * `GET /v1/health`
 *
 * Reports service status, build version, process uptime and a lightweight
 * database connectivity probe. Used by uptime monitors (§16.4) and the CI
 * smoke test. Authentication is intentionally NOT required for this route.
 */
export const healthRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.get<{ Reply: HealthResponse }>(
    '/health',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string', enum: ['ok', 'degraded', 'down'] },
              service: { type: 'string' },
              version: { type: 'string' },
              timestamp: { type: 'string' },
              uptimeSeconds: { type: 'number' },
              dependencies: {
                type: 'object',
                properties: {
                  database: { type: 'string', enum: ['connected', 'disconnected'] },
                },
              },
            },
          },
        },
      },
    },
    async (_request, reply) => {
      let dbOk = true;
      try {
        // Cheapest possible round-trip to the database.
        await prisma.$queryRaw`SELECT 1`;
      } catch {
        dbOk = false;
      }

      const status: HealthStatus = dbOk ? 'ok' : 'degraded';

      const body: HealthResponse = {
        status,
        service: SERVICE_NAME,
        version: APP_VERSION,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        dependencies: {
          database: dbOk ? 'connected' : 'disconnected',
        },
      };

      // 503 when a critical dependency is down, so load balancers can drain.
      const code = status === 'ok' ? 200 : 503;
      return reply.code(code).send(body);
    },
  );
};
