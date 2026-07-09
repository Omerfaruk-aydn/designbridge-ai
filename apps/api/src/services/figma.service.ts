import type { FigmaFileResponse } from './parsing/figma-types.js';
import { env } from '../config/env.js';
import { badRequest, unauthorized, forbidden, notFound } from '../utils/errors.js';

/**
 * Figma REST API client (§11.2).
 *
 * Provides typed access to the Figma file API endpoints. Token refresh
 * (§11.1 step 7) is handled centrally here so callers never need to worry
 * about expired access tokens.
 *
 * DB integration (reading/writing FigmaConnection) is intentionally kept
 * out of this layer — it is a pure HTTP client. The sync worker (Sprint 3)
 * will orchestrate: read encrypted tokens → decrypt → call this client →
 * re-encrypt + persist refreshed tokens.
 */

const FIGMA_API_BASE = 'https://api.figma.com';
const FIGMA_TOKEN_URL = 'https://www.figma.com/api/oauth/token';

/**
 * Fetch the complete file node tree from the Figma API.
 *
 * `GET /v1/files/:file_key` — the primary data source for the parsing
 * engine (§11.2). Returns the full document tree with all node properties
 * needed by the extractors.
 *
 * @param fileKey     The Figma file key (from the file URL or project record).
 * @param accessToken A decrypted Figma OAuth access token.
 * @throws HttpError(401) if the token is invalid/expired.
 * @throws HttpError(403) if the token lacks file_read scope.
 * @throws HttpError(404) if the file key doesn't exist.
 */
export async function fetchFigmaFile(
  fileKey: string,
  accessToken: string,
): Promise<FigmaFileResponse> {
  if (!fileKey) throw badRequest('Figma file key is required');

  const response = await fetch(`${FIGMA_API_BASE}/v1/files/${fileKey}`, {
    headers: { 'X-Figma-Token': accessToken },
  });

  if (!response.ok) {
    throw mapFigmaApiError(response.status, await safeReadError(response));
  }

  return (await response.json()) as FigmaFileResponse;
}

// --- Token refresh (§11.1 step 7) ---

export interface RefreshedFigmaToken {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

interface FigmaTokenRefreshResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

/**
 * Refresh an expired Figma access token using the refresh token grant.
 *
 * @param refreshToken A decrypted Figma OAuth refresh token.
 * @returns A new access + refresh token pair (Figma rotates the refresh token).
 * @throws HttpError(401) if the refresh token is invalid or expired.
 */
export async function refreshFigmaToken(refreshToken: string): Promise<RefreshedFigmaToken> {
  if (!env.FIGMA_OAUTH_CLIENT_ID || !env.FIGMA_OAUTH_CLIENT_SECRET) {
    throw badRequest('Figma OAuth is not configured');
  }

  const response = await fetch(FIGMA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.FIGMA_OAUTH_CLIENT_ID,
      client_secret: env.FIGMA_OAUTH_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    throw unauthorized('Failed to refresh Figma access token');
  }

  const data = (await response.json()) as FigmaTokenRefreshResponse;
  if (data.error || !data.access_token || !data.refresh_token) {
    throw unauthorized(data.error_description ?? 'Figma token refresh failed');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
  };
}

/**
 * Fetch a Figma file with automatic token refresh on 401.
 *
 * Convenience wrapper that retries once with a refreshed token if the
 * initial request fails with 401. The caller receives the refreshed
 * token so it can persist it (encrypt + update FigmaConnection).
 *
 * @returns The file response AND (if a refresh occurred) the new tokens.
 */
export async function fetchFigmaFileWithRefresh(
  fileKey: string,
  accessToken: string,
  refreshToken: string,
): Promise<{ file: FigmaFileResponse; refreshedToken?: RefreshedFigmaToken }> {
  try {
    const file = await fetchFigmaFile(fileKey, accessToken);
    return { file };
  } catch (err) {
    // Only retry on 401 — other errors (403, 404) won't be fixed by refresh.
    const isUnauthorized =
      err instanceof Error &&
      (err as { statusCode?: number }).statusCode === 401;
    if (isUnauthorized) {
      const refreshed = await refreshFigmaToken(refreshToken);
      const file = await fetchFigmaFile(fileKey, refreshed.accessToken);
      return { file, refreshedToken: refreshed };
    }
    throw err;
  }
}

// --- Error mapping ---

async function safeReadError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string; err?: string };
    return body.message ?? body.err ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

/**
 * Map Figma API HTTP status codes to our ApiError vocabulary.
 *
 * Returns an HttpError with a marker message for 401 so that
 * `fetchFigmaFileWithRefresh` can detect it and attempt a token refresh.
 */
function mapFigmaApiError(status: number, _detail: string): Error {
  switch (status) {
    case 401: {
      // Marker message so fetchFigmaFileWithRefresh can detect & retry.
      // statusCode: 401 ensures the error-handler maps it to UNAUTHORIZED
      // if it escapes without being retried.
      const err = new Error('FIGMA_UNAUTHORIZED');
      (err as Error & { statusCode: number }).statusCode = 401;
      return err;
    }
    case 403:
      return forbidden('Figma API access denied — check OAuth scopes');
    case 404:
      return notFound('Figma file not found — check the file key');
    case 429: {
      const err = new Error('Figma API rate limit exceeded');
      (err as Error & { statusCode: number }).statusCode = 429;
      return err;
    }
    default: {
      const err = new Error(`Figma API error (HTTP ${status})`);
      (err as Error & { statusCode: number }).statusCode = 502;
      return err;
    }
  }
}
