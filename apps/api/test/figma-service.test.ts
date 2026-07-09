import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { fetchFigmaFile, refreshFigmaToken, fetchFigmaFileWithRefresh } from '../src/services/figma.service.js';
import type { FigmaFileResponse } from '../src/services/parsing/figma-types.js';

/**
 * Unit tests for the Figma REST API client (§11.2).
 * The global `fetch` is mocked so these tests run without network access.
 */

const mockFileResponse: FigmaFileResponse = {
  name: 'Test File',
  lastModified: '2026-07-09T10:00:00Z',
  editorType: 'figma',
  version: '1',
  document: { id: '0:0', name: 'Document', type: 'DOCUMENT' },
};

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchFigmaFile', () => {
  it('fetches a file tree on success', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(mockFileResponse));

    const file = await fetchFigmaFile('abc123', 'valid-token');
    expect(file.name).toBe('Test File');

    const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(call[0]).toBe('https://api.figma.com/v1/files/abc123');
    const opts = call[1] as RequestInit;
    expect((opts.headers as Record<string, string>)['X-Figma-Token']).toBe('valid-token');
  });

  it('throws an error with statusCode 401 on unauthorized', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ message: 'Invalid token' }, 401));
    const err = await fetchFigmaFile('abc123', 'bad-token').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(401);
  });

  it('throws notFound (404) on 404 file not found', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ message: 'Not found' }, 404));
    const err = await fetchFigmaFile('missing', 'valid-token').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(404);
    expect((err as Error).message).toContain('not found');
  });

  it('throws forbidden (403) on 403 access denied', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ message: 'Forbidden' }, 403));
    const err = await fetchFigmaFile('abc123', 'token-no-scope').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(403);
    expect((err as Error).message).toContain('scopes');
  });

  it('throws with statusCode 429 on rate limit', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ message: 'Rate limited' }, 429));
    const err = await fetchFigmaFile('abc123', 'token').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(429);
  });

  it('throws with statusCode 502 on generic server error', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ message: 'Server error' }, 500));
    const err = await fetchFigmaFile('abc123', 'token').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(502);
  });

  it('throws badRequest (400) on empty file key', async () => {
    const err = await fetchFigmaFile('', 'token').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(400);
  });
});

describe('refreshFigmaToken', () => {
  it('exchanges a refresh token for a new access/refresh token pair', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }),
    );

    const result = await refreshFigmaToken('old-refresh');
    expect(result.accessToken).toBe('new-access');
    expect(result.refreshToken).toBe('new-refresh');
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('throws unauthorized when the refresh token is invalid', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({ error: 'invalid_grant' }, 400));
    const err = await refreshFigmaToken('bad-refresh').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(401);
  });
});

describe('fetchFigmaFileWithRefresh', () => {
  it('returns the file without refresh on success', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(mockFileResponse));
    const { file, refreshedToken } = await fetchFigmaFileWithRefresh('abc', 'token', 'refresh');
    expect(file.name).toBe('Test File');
    expect(refreshedToken).toBeUndefined();
  });

  it('refreshes the token and retries on 401', async () => {
    const mockFetch = globalThis.fetch as ReturnType<typeof vi.fn>;
    mockFetch.mockResolvedValueOnce(jsonResponse({ message: 'expired' }, 401)); // 1st: 401
    mockFetch.mockResolvedValueOnce(jsonResponse({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 })); // 2nd: refresh
    mockFetch.mockResolvedValueOnce(jsonResponse(mockFileResponse)); // 3rd: retry success

    const { file, refreshedToken } = await fetchFigmaFileWithRefresh('abc', 'expired', 'refresh');
    expect(file.name).toBe('Test File');
    expect(refreshedToken).toBeDefined();
    expect(refreshedToken!.accessToken).toBe('new-access');
  });

  it('does not retry on 404 (only 401 triggers refresh)', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse({ message: 'not found' }, 404));
    const err = await fetchFigmaFileWithRefresh('missing', 'token', 'refresh').catch((e) => e);
    expect((err as Error & { statusCode?: number }).statusCode).toBe(404);
    expect((globalThis.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
  });
});
