import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { User } from '@prisma/client';

import { prisma } from '../db/prisma.js';
import { env, ACCESS_TOKEN_TTL, REFRESH_TOKEN_TTL, BCRYPT_COST } from '../config/env.js';
import { generateRandomToken, hashToken, generateWorkspaceSlug } from '../utils/crypto.util.js';
import { conflict, unauthorized, badRequest } from '../utils/errors.js';
import { encrypt } from './token-encryption.js';
import type { GitHubUserProfile, FigmaTokenSet, FigmaUserProfile } from './oauth.service.js';
import type { AuthUser } from '@designbridge/shared-types';

/**
 * Core authentication service (§13.1).
 *
 * Responsibilities:
 *  - Email/password registration & login
 *  - JWT access token signing/verification (15-min TTL)
 *  - Opaque refresh token management with rotation + reuse detection (30-day TTL)
 *  - OAuth user provisioning (GitHub) and Figma connection management
 *
 * Security notes:
 *  - Passwords are hashed with bcrypt (cost 12+) — never stored in plaintext.
 *  - Refresh tokens are random 48-byte hex strings; only their SHA-256 hash
 *    is persisted, so a DB leak does not expose usable tokens.
 *  - GitHub/Figma OAuth tokens are AES-256-GCM encrypted at rest.
 */

// --- Types ---

export interface ClientInfo {
  userAgent?: string;
  ipAddress?: string;
}

interface AccessTokenPayload {
  userId: string;
  email: string;
  type: 'access';
}

// --- Password ---

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// --- Access Token (JWT, stateless) ---

export function signAccessToken(user: Pick<User, 'id' | 'email'>): string {
  const payload: AccessTokenPayload = {
    userId: user.id,
    email: user.email,
    type: 'access',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (payload.type !== 'access') throw new Error('Invalid token type');
    return payload;
  } catch {
    throw unauthorized('Invalid or expired access token');
  }
}

// --- Refresh Token (opaque, DB-backed for rotation + reuse detection) ---

async function createRefreshTokenRecord(
  userId: string,
  clientInfo: ClientInfo,
): Promise<{ rawToken: string; recordId: string }> {
  const rawToken = generateRandomToken();
  const tokenHash = hashToken(rawToken);

  const record = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      userAgent: clientInfo.userAgent,
      ipAddress: clientInfo.ipAddress,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL * 1000),
    },
    select: { id: true },
  });

  return { rawToken, recordId: record.id };
}

async function revokeAllUserTokens(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

// --- Helpers ---

export function toAuthUser(user: User): AuthUser {
  return { id: user.id, email: user.email, fullName: user.fullName };
}

export async function issueTokensForUser(
  user: Pick<User, 'id' | 'email'>,
  clientInfo: ClientInfo,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = signAccessToken(user);
  const { rawToken: refreshToken } = await createRefreshTokenRecord(user.id, clientInfo);
  return { accessToken, refreshToken };
}

// --- Email/Password Auth Flows ---

export async function registerUser(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ userId: string; message: string }> {
  const { email, password, fullName } = params;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await hashPassword(password);
  const slug = generateWorkspaceSlug(email);

  // Atomically create the user + a personal workspace where they are OWNER.
  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: { email, passwordHash, fullName },
    });

    await tx.workspace.create({
      data: {
        name: 'Personal',
        slug,
        members: {
          create: { userId: newUser.id, role: 'OWNER', joinedAt: new Date() },
        },
      },
    });

    return newUser;
  });

  return {
    userId: user.id,
    message: 'Verification email sent',
  };
}

export async function loginUser(
  params: { email: string; password: string },
  clientInfo: ClientInfo,
): Promise<{ accessToken: string; refreshToken: string; user: AuthUser }> {
  const { email, password } = params;

  const user = await prisma.user.findUnique({ where: { email } });
  // Don't reveal whether the email exists — use a generic message.
  if (!user || !user.passwordHash) {
    throw unauthorized('Invalid email or password');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw unauthorized('Invalid email or password');
  }

  const { accessToken, refreshToken } = await issueTokensForUser(user, clientInfo);

  return { accessToken, refreshToken, user: toAuthUser(user) };
}

export async function refreshTokens(
  refreshToken: string,
  clientInfo: ClientInfo,
): Promise<{ accessToken: string; refreshToken: string }> {
  const tokenHash = hashToken(refreshToken);

  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored) {
    throw unauthorized('Invalid refresh token');
  }

  // REUSE DETECTION (§13.1): a revoked token being presented again means
  // an attacker may have stolen it. Revoke ALL of the user's tokens as a
  // defensive measure.
  if (stored.revokedAt) {
    await revokeAllUserTokens(stored.userId);
    throw unauthorized('Refresh token reuse detected — all sessions revoked');
  }

  if (stored.expiresAt < new Date()) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    throw unauthorized('Refresh token expired');
  }

  // ROTATION: issue a new token, then revoke the old one and link them.
  const { rawToken: newRawToken, recordId: newRecordId } = await createRefreshTokenRecord(
    stored.userId,
    clientInfo,
  );

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedByTokenId: newRecordId },
  });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: stored.userId } });
  const accessToken = signAccessToken(user);

  return { accessToken, refreshToken: newRawToken };
}

// --- OAuth: GitHub user provisioning ---

export async function findOrCreateUserFromGitHub(info: GitHubUserProfile): Promise<User> {
  // 1. Existing GitHub-linked user — just refresh the encrypted access token.
  const byGithubId = await prisma.user.findUnique({ where: { githubId: info.githubId } });
  if (byGithubId) {
    return prisma.user.update({
      where: { id: byGithubId.id },
      data: { githubAccessToken: encrypt(info.accessToken) },
    });
  }

  // 2. Existing user with same email — link GitHub account to it.
  if (info.email) {
    const byEmail = await prisma.user.findUnique({ where: { email: info.email } });
    if (byEmail) {
      return prisma.user.update({
        where: { id: byEmail.id },
        data: {
          githubId: info.githubId,
          githubAccessToken: encrypt(info.accessToken),
          ...(info.name && !byEmail.fullName ? { fullName: info.name } : {}),
          ...(info.avatarUrl && !byEmail.avatarUrl ? { avatarUrl: info.avatarUrl } : {}),
        },
      });
    }
  }

  // 3. New user — create account + personal workspace.
  if (!info.email) {
    throw badRequest('GitHub account has no public email — cannot register');
  }

  const userEmail = info.email;
  const slug = generateWorkspaceSlug(userEmail);

  return prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: userEmail,
        fullName: info.name,
        avatarUrl: info.avatarUrl,
        githubId: info.githubId,
        githubAccessToken: encrypt(info.accessToken),
        emailVerified: true, // GitHub-verified email
      },
    });

    await tx.workspace.create({
      data: {
        name: 'Personal',
        slug,
        members: {
          create: { userId: newUser.id, role: 'OWNER', joinedAt: new Date() },
        },
      },
    });

    return newUser;
  });
}

// --- OAuth: Figma connection management ---

export async function connectFigmaAccount(
  userId: string,
  tokens: FigmaTokenSet,
  profile: FigmaUserProfile,
): Promise<void> {
  // Encrypt tokens before persistence (§13.3 — AES-256-GCM at rest).
  const encryptedAccess = encrypt(tokens.accessToken);
  const encryptedRefresh = encrypt(tokens.refreshToken);

  // Upsert: one Figma connection per user (@@unique([userId])).
  await prisma.figmaConnection.upsert({
    where: { userId },
    create: {
      userId,
      figmaUserId: profile.figmaUserId,
      accessToken: encryptedAccess,
      refreshToken: encryptedRefresh,
      tokenExpiresAt: tokens.expiresAt,
    },
    update: {
      figmaUserId: profile.figmaUserId,
      accessToken: encryptedAccess,
      refreshToken: encryptedRefresh,
      tokenExpiresAt: tokens.expiresAt,
    },
  });
}
