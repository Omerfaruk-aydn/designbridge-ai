import { z } from 'zod';
import type { MemberRole } from '@designbridge/shared-types';

/**
 * Zod validation schemas for workspace & member management (§9.2).
 *
 * Used in route handlers to validate incoming JSON before it reaches the
 * service/database layer. Provides clear, field-level error messages that
 * the error-handler plugin surfaces as `ApiErrorResponse.details`.
 */

export const createWorkspaceSchema = z.object({
  name: z.string().min(1, 'Workspace name is required').max(100, 'Workspace name must be 100 characters or less'),
});

export const inviteMemberSchema = z.object({
  email: z.string().email('Invalid email address').max(254),
  role: z.enum(['ADMIN', 'DEVELOPER', 'VIEWER'] as const satisfies readonly Exclude<MemberRole, 'OWNER'>[]),
});

export const changeRoleSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'DEVELOPER', 'VIEWER'] as const satisfies readonly MemberRole[]),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
