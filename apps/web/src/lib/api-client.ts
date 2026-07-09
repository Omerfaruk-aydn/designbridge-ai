/**
 * Web API client.
 *
 * Thin wrapper around the DesignBridge Core API. On the server, reads
 * the auth cookie and forwards it. On the client, uses the stored token.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(err.error?.message ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string; refreshToken: string }>('/auth/login', { method: 'POST', body: { email, password } }),

  register: (email: string, password: string, fullName: string) =>
    request<{ accessToken: string; refreshToken: string }>('/auth/register', { method: 'POST', body: { email, password, fullName } }),

  listProjects: (workspaceId: string, token: string) =>
    request<{ projects: { id: string; name: string; figmaFileKey: string; lastSyncedAt: string | null }[] }>(`/workspaces/${workspaceId}/projects`, { token }),

  getProject: (projectId: string, token: string) =>
    request<{ id: string; name: string; figmaFileKey: string; lastSyncedAt: string | null; latestSnapshot: object | null }>(`/projects/${projectId}`, { token }),

  createProject: (workspaceId: string, name: string, figmaFileUrl: string, token: string) =>
    request<{ id: string; figmaFileKey: string }>(`/workspaces/${workspaceId}/projects`, { method: 'POST', body: { name, figmaFileUrl }, token }),

  triggerSync: (projectId: string, token: string) =>
    request<{ jobId: string }>(`/projects/${projectId}/sync`, { method: 'POST', token }),

  listSnapshots: (projectId: string, token: string) =>
    request<{ snapshots: { version: number; createdAt: string; tokenCount: number }[] }>(`/projects/${projectId}/snapshots`, { token }),
};
