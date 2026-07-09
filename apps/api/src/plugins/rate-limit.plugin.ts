import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { isTest } from '../config/env.js';

/**
 * Rate-limit plugin (§13.5).
 *
 * Registered globally but with `global: false` so that only routes that
 * explicitly opt in via `config.rateLimit` are throttled. This keeps the
 * health endpoint and other public routes unrestricted while protecting
 * auth endpoints from brute-force attacks.
 *
 * In production the default in-memory store should be replaced with a
 * Redis-backed store for distributed rate limiting across instances.
 */
export const rateLimitPlugin: FastifyPluginAsync = async (app: FastifyInstance) => {
  await app.register(rateLimit, {
    global: false,
    // In test mode, allow generous limits so parallel test runs don't trip.
    max: isTest ? 1000 : 100,
    timeWindow: '1 minute',
  });
};
