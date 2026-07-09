import { prisma } from '../db/prisma.js';
import { forbidden } from '../utils/errors.js';
import type { MemberRole } from '@designbridge/shared-types';

/**
 * RBAC (Role-Based Access Control) middleware helpers.
 *
 * These functions verify that the authenticated user has the required
 * membership and role for a given workspace. They are designed to be
 * called from route handlers after the `app.authenticate` preHandler
 * has populated `request.user`.
 *
 * Usage:
 *
 *   // Require that the caller is at least a member
 *   await requireMember(workspaceId, request.user!.userId);
 *
 *   // Require a specific role (OWNER or ADMIN)
 *   await requireRole(workspaceId, request.user!.userId, ['OWNER', 'ADMIN']);
 */

/**
 * Verify that the user is a member of the workspace (any role).
 *
 * Throws `FORBIDDEN` if the user has no membership record for the workspace.
 */
export async function requireMember(workspaceId: string, userId: string): Promise<void> {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });

  if (!membership) {
    throw forbidden('You are not a member of this workspace');
  }
}

/**
 * Verify that the user has one of the allowed roles in the workspace.
 *
 * Throws `FORBIDDEN` if the user has no membership **or** their current
 * role is not included in `allowedRoles`.
 */
export async function requireRole(
  workspaceId: string,
  userId: string,
  allowedRoles: readonly MemberRole[],
): Promise<void> {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });

  if (!membership) {
    throw forbidden('You are not a member of this workspace');
  }

  if (!allowedRoles.includes(membership.role as MemberRole)) {
    throw forbidden('Insufficient permissions');
  }
}
