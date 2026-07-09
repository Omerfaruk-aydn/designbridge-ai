import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';

import { env, isProduction, LOG_LEVEL } from './config/env.js';
import { requestIdPlugin } from './plugins/request-id.plugin.js';
import { errorHandlerPlugin } from './plugins/error-handler.js';
import { rateLimitPlugin } from './plugins/rate-limit.plugin.js';
import { authPlugin } from './plugins/auth.plugin.js';
import { healthRoutes } from './routes/health.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { projectRoutes } from './routes/project.routes.js';
import { syncRoutes } from './routes/sync.routes.js';
import { workspaceRoutes } from './routes/workspace.routes.js';
import { billingRoutes } from './routes/billing.routes.js';
import { webhookRoutes } from './routes/webhooks.routes.js';
import { API_BASE_PATH } from '@designbridge/shared-types';

export interface BuildAppOptions {
  /** Override the logger (used by tests to silence output). */
  logger?: FastifyInstance['log'] | boolean;
}

/**
 * Build the Fastify application *without* listening on a port.
 *
 * Separating build from listen keeps the app trivially testable with
 * `light-my-request` (injection without binding a socket).
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? { level: LOG_LEVEL },
  });

  // CORS — permissive in dev/preview; tighten via env in production later.
  await app.register(cors, {
    origin: isProduction ? false : true,
    credentials: true,
  });

  // Signed cookies for OAuth state (CSRF protection, §13.4).
  await app.register(cookie, {
    secret: env.JWT_ACCESS_SECRET,
  });

  // Request-ID — must be registered first so every downstream plugin
  // and handler can access `request.requestId` for tracing.
  await app.register(requestIdPlugin);

  // Rate limiting — per-route opt-in via config.rateLimit (§13.5).
  await app.register(rateLimitPlugin);

  // Auth decorators (authenticate, optionalAuth) — global scope via fp().
  await app.register(authPlugin);

  // Centralized error → ApiErrorResponse normalization.
  await app.register(errorHandlerPlugin);

  // All public API routes are mounted under the versioned prefix.
  await app.register(healthRoutes, { prefix: API_BASE_PATH });
  await app.register(authRoutes, { prefix: API_BASE_PATH });
  await app.register(projectRoutes, { prefix: API_BASE_PATH });
  await app.register(syncRoutes, { prefix: API_BASE_PATH });
  await app.register(workspaceRoutes, { prefix: API_BASE_PATH });
  await app.register(billingRoutes, { prefix: API_BASE_PATH });

  // Webhook routes are mounted outside the API prefix — they are called
  // directly by Figma / Stripe at /webhooks/* (§13.4).
  await app.register(webhookRoutes);

  return app;
}
