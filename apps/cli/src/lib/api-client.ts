import { readCredentials } from './config.js';
import type {
  ProjectListResponse,
  CreateProjectResponse,
  SyncResponse,
  SyncJobResponse,
  SnapshotListResponse,
  LatestSnapshotResponse,
} from '@designbridge/shared-types';

/**
 * CLI API client (§10).
 *
 * Thin HTTP wrapper around the Core API. Reads credentials from the
 * global config file and attaches the Bearer token to every request.
 * All methods throw on non-2xx responses.
 */

function getApiBase(): string {
  const creds = readCredentials();
  return creds?.apiBaseUrl ?? 'http://localhost:3001/v1';
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const creds = readCredentials();
  if (creds?.accessToken) h['Authorization'] = `Bearer ${creds.accessToken}`;
  return h;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, {
    method,
    headers: headers(),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg = (errBody as { error?: { message?: string } })?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(msg);
  }

  // Handle 204 No Content
  if (res.status === 204) return undefined as T;
  return res.json() as T;
}

// --- Workspaces ---

export async function listWorkspaces() {
  return request<{ workspaces: { id: string; name: string; slug: string }[] }>('GET', '/workspaces');
}

// --- Projects ---

export async function listProjects(workspaceId: string): Promise<ProjectListResponse> {
  return request<ProjectListResponse>('GET', `/workspaces/${workspaceId}/projects`);
}

export async function createProject(workspaceId: string, name: string, figmaFileUrl: string): Promise<CreateProjectResponse> {
  return request<CreateProjectResponse>('POST', `/workspaces/${workspaceId}/projects`, { name, figmaFileUrl });
}

export async function getProject(projectId: string) {
  return request<{
    id: string; name: string; figmaFileKey: string; figmaFileName?: string;
    lastSyncedAt: string | null;
    latestSnapshot: { version: number; createdAt: string; tokenCount: number } | null;
  }>('GET', `/projects/${projectId}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  return request<void>('DELETE', `/projects/${projectId}`);
}

// --- Sync ---

export async function triggerSync(projectId: string): Promise<SyncResponse> {
  return request<SyncResponse>('POST', `/projects/${projectId}/sync`);
}

export async function getSyncJob(jobId: string): Promise<SyncJobResponse> {
  return request<SyncJobResponse>('GET', `/sync-jobs/${jobId}`);
}

export async function listSnapshots(projectId: string): Promise<SnapshotListResponse> {
  return request<SnapshotListResponse>('GET', `/projects/${projectId}/snapshots`);
}

export async function getLatestSnapshot(projectId: string): Promise<LatestSnapshotResponse> {
  return request<LatestSnapshotResponse>('GET', `/projects/${projectId}/snapshots/latest`);
}
