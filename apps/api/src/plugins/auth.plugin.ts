import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

import { verifyAccessToken } from '../services/auth.service.js';
import { unauthorized } from '../utils/errors.js';

/**
 * Auth plugin — registers the `authenticate` and `optionalAuth` decorators
 * on the Fastify instance.
 *
 * `authenticate` is used as a `preHandler` on protected routes; it verifies
 * the JWT access token from the `Authorization: Bearer <token>` header and
 * attaches the decoded payload to `request.user`.
 *
 * `optionalAuth` does the same but silently skips if no token is present
 * (used for routes that behave differently for authenticated vs anonymous
 * callers).
 */

export interface AuthPayload {
  userId: string;
  email: string;
}

// --- Fastify type augmentation ---
declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    optionalAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    user?: AuthPayload;
  }
}

const authPluginImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.decorate('authenticate', async (request: FastifyRequest, _reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    console.error('AUTH DEBUG headers:', JSON.stringify(request.headers));
    console.error('AUTH DEBUG authHeader:', authHeader);
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw unauthorized('Missing or invalid Authorization header');
    }
    const token = authHeader.slice(7);
    try {
      request.user = verifyAccessToken(token);
    } catch (err) {
      console.error('AUTH DEBUG verify failed:', err instanceof Error ? err.message : String(err));
      throw unauthorized('Invalid or expired access token');
    }
  });

  app.decorate('optionalAuth', async (request: FastifyRequest, _reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return;
    try {
      const token = authHeader.slice(7);
      request.user = verifyAccessToken(token);
    } catch {
      // Silently ignore — optionalAuth doesn't fail on invalid tokens.
    }
  });
};

export const authPlugin = fp(authPluginImpl, { name: 'designbridge-auth' });
