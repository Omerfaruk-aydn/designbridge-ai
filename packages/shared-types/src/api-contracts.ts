/**
 * REST API contract types for DesignBridge AI Core API.
 *
 * Mirrors the endpoint contracts documented in
 * `designbridge-ai-proje-spesifikasyonu.md` §9.
 *
 * All endpoints live under the base URL `https://api.designbridge.ai/v1`.
 * Authentication is via `Authorization: Bearer <token>` (JWT session token
 * or API key).
 */

/** API version prefix. */
export const API_VERSION = 'v1' as const;
export const API_BASE_PATH = `/v1` as const;

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

export type HealthStatus = 'ok' | 'degraded' | 'down';

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  /** Dependency connectivity probe results. */
  dependencies: {
    database: 'connected' | 'disconnected';
  };
}

// ---------------------------------------------------------------------------
// Error envelope
// ---------------------------------------------------------------------------

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'USAGE_LIMIT_EXCEEDED'
  | 'FIGMA_API_ERROR'
  | 'INTERNAL_ERROR';

/**
 * Standard error response body. Fastify error handler normalizes all
 * thrown errors into this shape.
 */
export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    /** Optional field-level validation details. */
    details?: Record<string, unknown>[];
  };
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface RegisterResponse {
  userId: string;
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface RefreshResponse {
  accessToken: string;
  /** Rotated refresh token (§13.1 — each refresh issues a new token). */
  refreshToken: string;
}

// ---------------------------------------------------------------------------
// Workspaces
// ---------------------------------------------------------------------------

export type Plan = 'FREE' | 'PRO' | 'TEAM' | 'ENTERPRISE';
export type MemberRole = 'OWNER' | 'ADMIN' | 'DEVELOPER' | 'VIEWER';

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  role: MemberRole;
}

export interface WorkspaceListResponse {
  workspaces: WorkspaceSummary[];
}

export interface CreateWorkspaceRequest {
  name: string;
}

export interface CreateWorkspaceResponse {
  id: string;
  slug: string;
}

export interface InviteMemberRequest {
  email: string;
  role: Exclude<MemberRole, 'OWNER'>;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export interface ProjectSummary {
  id: string;
  name: string;
  figmaFileKey: string;
  lastSyncedAt: string | null;
}

export interface ProjectListResponse {
  projects: ProjectSummary[];
}

export interface CreateProjectRequest {
  name: string;
  /** Full Figma URL — the fileKey is parsed from it server-side. */
  figmaFileUrl: string;
}

export interface CreateProjectResponse {
  id: string;
  figmaFileKey: string;
}

export interface UpdateProjectRequest {
  name?: string;
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

export type JobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TriggerSource = 'MANUAL' | 'WEBHOOK' | 'SCHEDULED' | 'API';

export interface SyncRequest {
  force?: boolean;
}

export interface SyncResponse {
  jobId: string;
  status: 'PENDING';
}

export interface SyncJobResponse {
  id: string;
  status: JobStatus;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
}

export interface SnapshotSummary {
  version: number;
  createdAt: string;
  tokenCount: number;
}

export interface SnapshotListResponse {
  snapshots: SnapshotSummary[];
}

export interface LatestSnapshotResponse {
  version: number;
  designJson: unknown;
  designMd: string;
  tokenCount: number;
}
