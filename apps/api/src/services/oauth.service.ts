import { env } from '../config/env.js';
import { badRequest, unauthorized } from '../utils/errors.js';

/**
 * OAuth service — HTTP communication with GitHub and Figma APIs.
 *
 * Stateless: builds auth URLs, exchanges codes for tokens, fetches user
 * profiles. All persistence (user creation, encryption, DB writes) is
 * handled by auth.service.ts. Uses built-in `fetch` (Node 22+).
 */

// --- Types ---

export interface GitHubUserProfile {
  githubId: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  accessToken: string;
}

export interface FigmaTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface FigmaUserProfile {
  figmaUserId: string;
  email: string;
  name: string;
  avatarUrl: string;
}

// --- GitHub OAuth ---

const GITHUB_AUTH_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_USER = 'https://api.github.com/user';
const GITHUB_API_EMAILS = 'https://api.github.com/user/emails';
const GITHUB_SCOPES = 'read:user user:email';

export function getGitHubAuthUrl(state: string): string {
  if (!env.GITHUB_OAUTH_CLIENT_ID) {
    throw badRequest('GitHub OAuth is not configured');
  }
  const params = new URLSearchParams({
    client_id: env.GITHUB_OAUTH_CLIENT_ID,
    redirect_uri: env.GITHUB_OAUTH_REDIRECT_URI,
    scope: GITHUB_SCOPES,
    state,
  });
  return `${GITHUB_AUTH_URL}?${params.toString()}`;
}

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
}

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

export async function exchangeGitHubCode(code: string): Promise<GitHubUserProfile> {
  const tokenRes = await fetch(GITHUB_TOKEN_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_OAUTH_CLIENT_ID,
      client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_OAUTH_REDIRECT_URI,
    }),
  });

  if (!tokenRes.ok) throw unauthorized('Failed to exchange GitHub authorization code');

  const tokenData = (await tokenRes.json()) as GitHubTokenResponse;
  if (tokenData.error || !tokenData.access_token) {
    throw unauthorized(tokenData.error_description ?? 'GitHub OAuth token exchange failed');
  }

  const accessToken = tokenData.access_token;

  const userRes = await fetch(GITHUB_API_USER, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
  });
  if (!userRes.ok) throw unauthorized('Failed to fetch GitHub user profile');

  const ghUser = (await userRes.json()) as GitHubUser;

  // If email is private, fetch from /user/emails
  let email = ghUser.email;
  if (!email) {
    const emailsRes = await fetch(GITHUB_API_EMAILS, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
    });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as GitHubEmail[];
      const primary = emails.find((e) => e.primary && e.verified) ?? emails[0];
      if (primary) email = primary.email;
    }
  }

  return {
    githubId: String(ghUser.id),
    email,
    name: ghUser.name ?? ghUser.login,
    avatarUrl: ghUser.avatar_url,
    accessToken,
  };
}

// --- Figma OAuth ---

const FIGMA_AUTH_URL = 'https://www.figma.com/oauth';
const FIGMA_TOKEN_URL = 'https://www.figma.com/api/oauth/token';
const FIGMA_API_ME = 'https://api.figma.com/v1/me';
const FIGMA_SCOPES = 'file_read';

export function getFigmaAuthUrl(state: string): string {
  if (!env.FIGMA_OAUTH_CLIENT_ID) {
    throw badRequest('Figma OAuth is not configured');
  }
  const params = new URLSearchParams({
    client_id: env.FIGMA_OAUTH_CLIENT_ID,
    redirect_uri: env.FIGMA_OAUTH_REDIRECT_URI,
    scope: FIGMA_SCOPES,
    state,
    response_type: 'code',
  });
  return `${FIGMA_AUTH_URL}?${params.toString()}`;
}

interface FigmaTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
}

interface FigmaUser {
  id: string;
  email: string;
  name: string;
  handle: string;
  img_url: string | null;
}

export async function exchangeFigmaCode(
  code: string,
): Promise<{ tokens: FigmaTokenSet; profile: FigmaUserProfile }> {
  const tokenRes = await fetch(FIGMA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.FIGMA_OAUTH_CLIENT_ID,
      client_secret: env.FIGMA_OAUTH_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: env.FIGMA_OAUTH_REDIRECT_URI,
    }),
  });

  if (!tokenRes.ok) throw unauthorized('Failed to exchange Figma authorization code');

  const tokenData = (await tokenRes.json()) as FigmaTokenResponse;
  if (tokenData.error || !tokenData.access_token || !tokenData.refresh_token) {
    throw unauthorized('Figma OAuth token exchange failed');
  }

  const tokens: FigmaTokenSet = {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    expiresAt: new Date(Date.now() + (tokenData.expires_in ?? 3600) * 1000),
  };

  const meRes = await fetch(FIGMA_API_ME, {
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
  });
  if (!meRes.ok) throw unauthorized('Failed to fetch Figma user profile');

  const figmaUser = (await meRes.json()) as FigmaUser;

  const profile: FigmaUserProfile = {
    figmaUserId: figmaUser.id,
    email: figmaUser.email,
    name: figmaUser.name,
    avatarUrl: figmaUser.img_url ?? '',
  };

  return { tokens, profile };
}
