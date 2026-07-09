import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import type { ZodSchema } from 'zod';

import {
  registerUser,
  loginUser,
  refreshTokens,
  findOrCreateUserFromGitHub,
  connectFigmaAccount,
  issueTokensForUser,
  type ClientInfo,
} from '../services/auth.service.js';
import {
  getGitHubAuthUrl,
  exchangeGitHubCode,
  getFigmaAuthUrl,
  exchangeFigmaCode,
} from '../services/oauth.service.js';
import { registerSchema, loginSchema, refreshSchema } from '../schemas/auth.schema.js';
import { badRequest, unauthorized } from '../utils/errors.js';
import { generateOAuthState } from '../utils/crypto.util.js';
import { env, isProduction } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import type { RegisterResponse, LoginResponse, RefreshResponse } from '@designbridge/shared-types';

/**
 * Auth routes plugin — mounts all §9.1 authentication endpoints under the
 * versioned API prefix (`/v1`).
 *
 *  POST /auth/register      — email/password registration
 *  POST /auth/login         — email/password login
 *  POST /auth/refresh       — refresh token rotation
 *  GET  /auth/oauth/github  — GitHub OAuth redirect
 *  GET  /auth/oauth/github/callback — GitHub OAuth callback
 *  GET  /auth/oauth/figma   — Figma OAuth redirect (auth required)
 *  GET  /auth/oauth/figma/callback  — Figma OAuth callback
 */

// --- Helpers ---

function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw badRequest(
      result.error.issues[0]?.message ?? 'Validation failed',
      result.error.issues as unknown as Record<string, unknown>[],
    );
  }
  return result.data;
}

function getClientInfo(request: FastifyRequest): ClientInfo {
  return {
    userAgent: request.headers['user-agent'],
    ipAddress: request.ip,
  };
}

const OAUTH_COOKIE = 'oauth_state';

function setOAuthStateCookie(reply: FastifyReply, value: { state: string; userId?: string }): void {
  reply.setCookie(OAUTH_COOKIE, JSON.stringify(value), {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/v1/auth/oauth',
    maxAge: 300, // 5 minutes
    signed: true,
  });
}

function readOAuthStateCookie(request: FastifyRequest): { state: string; userId?: string } {
  const raw = request.cookies[OAUTH_COOKIE];
  if (!raw) throw unauthorized('Missing OAuth state cookie');
  const unsigned = request.unsignCookie(raw);
  if (!unsigned.valid) throw unauthorized('Invalid OAuth state cookie');
  return JSON.parse(unsigned.value ?? '{}') as { state: string; userId?: string };
}

function clearOAuthStateCookie(reply: FastifyReply): void {
  reply.clearCookie(OAUTH_COOKIE, { path: '/v1/auth/oauth' });
}

// --- Routes ---

export const authRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // POST /auth/register
  app.post(
    '/auth/register',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (request, reply): Promise<RegisterResponse> => {
      const { email, password, fullName } = parseBody(registerSchema, request.body);
      const result = await registerUser({ email, password, fullName });
      return reply.code(201).send(result);
    },
  );

  // POST /auth/login
  app.post(
    '/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request, reply): Promise<LoginResponse> => {
      const { email, password } = parseBody(loginSchema, request.body);
      const result = await loginUser({ email, password }, getClientInfo(request));
      return reply.send(result);
    },
  );

  // POST /auth/refresh
  app.post(
    '/auth/refresh',
    { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } },
    async (request, reply): Promise<RefreshResponse> => {
      const { refreshToken } = parseBody(refreshSchema, request.body);
      const result = await refreshTokens(refreshToken, getClientInfo(request));
      return reply.send(result);
    },
  );

  // GET /auth/me — return current user profile
  app.get(
    '/auth/me',
    { preHandler: [app.authenticate] },
    async (request) => {
      const user = await prisma.user.findUnique({ where: { id: request.user!.userId } });
      if (!user) throw unauthorized('User not found');
      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
      };
    },
  );

  // --- OAuth: GitHub ---

  // GET /auth/oauth/github — redirect to GitHub consent screen
  app.get('/auth/oauth/github', async (_request, reply) => {
    const state = generateOAuthState();
    setOAuthStateCookie(reply, { state });
    return reply.redirect(getGitHubAuthUrl(state));
  });

  // GET /auth/oauth/github/callback — handle GitHub callback
  app.get('/auth/oauth/github/callback', async (request, reply) => {
    const { code, state } = request.query as { code?: string; state?: string };
    const errorRedirect = `${env.OAUTH_FRONTEND_REDIRECT_URL}/auth/callback`;

    if (!code || !state) {
      return reply.redirect(`${errorRedirect}?error=missing_params`);
    }

    try {
      const cookie = readOAuthStateCookie(request);
      if (cookie.state !== state) throw unauthorized('OAuth state mismatch');

      const ghProfile = await exchangeGitHubCode(code);
      const user = await findOrCreateUserFromGitHub(ghProfile);
      const { accessToken, refreshToken } = await issueTokensForUser(user, getClientInfo(request));

      clearOAuthStateCookie(reply);
      const params = new URLSearchParams({ accessToken, refreshToken });
      return reply.redirect(`${errorRedirect}?${params.toString()}`);
    } catch (err) {
      app.log.error({ err }, 'GitHub OAuth callback failed');
      clearOAuthStateCookie(reply);
      const msg = err instanceof Error ? err.message : 'OAuth failed';
      return reply.redirect(`${errorRedirect}?error=${encodeURIComponent(msg)}`);
    }
  });

  // --- OAuth: Figma ---

  // GET /auth/oauth/figma — redirect to Figma consent screen (auth required)
  app.get('/auth/oauth/figma', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user?.userId;
    if (!userId) throw unauthorized('Not authenticated');

    const state = generateOAuthState();
    setOAuthStateCookie(reply, { state, userId });
    return reply.redirect(getFigmaAuthUrl(state));
  });

  // GET /auth/oauth/figma/callback — handle Figma callback
  app.get('/auth/oauth/figma/callback', async (request, reply) => {
    const { code, state } = request.query as { code?: string; state?: string };
    const errorRedirect = `${env.OAUTH_FRONTEND_REDIRECT_URL}/settings/integrations`;

    if (!code || !state) {
      return reply.redirect(`${errorRedirect}?error=missing_params`);
    }

    try {
      const cookie = readOAuthStateCookie(request);
      if (cookie.state !== state || !cookie.userId) {
        throw unauthorized('OAuth state mismatch');
      }

      const { tokens, profile } = await exchangeFigmaCode(code);
      await connectFigmaAccount(cookie.userId, tokens, profile);

      clearOAuthStateCookie(reply);
      return reply.redirect(`${errorRedirect}?figma=connected`);
    } catch (err) {
      app.log.error({ err }, 'Figma OAuth callback failed');
      clearOAuthStateCookie(reply);
      const msg = err instanceof Error ? err.message : 'OAuth failed';
      return reply.redirect(`${errorRedirect}?error=${encodeURIComponent(msg)}`);
    }
  });
};
