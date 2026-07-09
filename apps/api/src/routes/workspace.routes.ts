import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { randomBytes } from 'node:crypto';

import { prisma } from '../db/prisma.js';
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  changeRoleSchema,
} from '../schemas/workspace.schema.js';
import { requireMember, requireRole } from '../middleware/rbac.js';
import { slugify } from '../utils/crypto.util.js';
import { badRequest, notFound, forbidden, conflict } from '../utils/errors.js';
import type {
  WorkspaceListResponse,
  WorkspaceSummary,
  CreateWorkspaceResponse,
  MemberRole,
} from '@designbridge/shared-types';

/**
 * Workspace routes (§9.2).
 *
 * All routes require authentication. Role-based access control (RBAC) is
 * enforced via the `requireMember` and `requireRole` helpers from the
 * RBAC middleware module.
 *
 *   GET    /workspaces                                — list user's workspaces
 *   POST   /workspaces                                — create workspace
 *   GET    /workspaces/:workspaceId                   — get workspace details
 *   GET    /workspaces/:workspaceId/members           — list members
 *   POST   /workspaces/:workspaceId/members/invite    — invite member by email
 *   PATCH  /workspaces/:workspaceId/members/:userId   — change member role
 *   DELETE /workspaces/:workspaceId/members/:userId   — remove member
 *   DELETE /workspaces/:workspaceId                   — delete workspace
 */
export const workspaceRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // -------------------------------------------------------------------------
  // GET /workspaces — list the authenticated user's workspaces
  // -------------------------------------------------------------------------
  app.get(
    '/workspaces',
    { preHandler: [app.authenticate] },
    async (request): Promise<WorkspaceListResponse> => {
      const userId = request.user!.userId;

      const memberships = await prisma.workspaceMember.findMany({
        where: { userId },
        include: { workspace: true },
        orderBy: { invitedAt: 'desc' },
      });

      const workspaces: WorkspaceSummary[] = memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: m.workspace.slug,
        plan: m.workspace.plan,
        role: m.role as MemberRole,
      }));

      return { workspaces };
    },
  );

  // -------------------------------------------------------------------------
  // POST /workspaces — create a new workspace (caller becomes OWNER)
  // -------------------------------------------------------------------------
  app.post(
    '/workspaces',
    { preHandler: [app.authenticate] },
    async (request, reply): Promise<CreateWorkspaceResponse> => {
      const userId = request.user!.userId;

      const parsed = createWorkspaceSchema.safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(
          'Invalid workspace data',
          parsed.error.issues as unknown as Record<string, unknown>[],
        );
      }

      // Generate a unique slug from the workspace name.
      const base = slugify(parsed.data.name) || 'workspace';
      const suffix = randomBytes(3).toString('hex');
      const slug = `${base}-${suffix}`;

      // Atomically create workspace + OWNER membership.
      const workspace = await prisma.$transaction(async (tx) => {
        const ws = await tx.workspace.create({
          data: { name: parsed.data.name, slug, plan: 'FREE' },
        });

        await tx.workspaceMember.create({
          data: { workspaceId: ws.id, userId, role: 'OWNER', joinedAt: new Date() },
        });

        return ws;
      });

      reply.status(201);
      return { id: workspace.id, slug: workspace.slug };
    },
  );

  // -------------------------------------------------------------------------
  // GET /workspaces/:workspaceId — get workspace details
  // -------------------------------------------------------------------------
  app.get<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      await requireMember(workspaceId, userId);

      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        include: {
          _count: { select: { members: true, projects: true } },
        },
      });

      if (!workspace) throw notFound('Workspace not found');

      return {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        plan: workspace.plan,
        createdAt: workspace.createdAt.toISOString(),
        updatedAt: workspace.updatedAt.toISOString(),
        memberCount: workspace._count.members,
        projectCount: workspace._count.projects,
      };
    },
  );

  // -------------------------------------------------------------------------
  // GET /workspaces/:workspaceId/members — list members
  // -------------------------------------------------------------------------
  app.get<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/members',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      await requireMember(workspaceId, userId);

      const members = await prisma.workspaceMember.findMany({
        where: { workspaceId },
        include: {
          user: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
        },
        orderBy: { invitedAt: 'asc' },
      });

      return {
        members: members.map((m) => ({
          id: m.id,
          userId: m.user.id,
          email: m.user.email,
          fullName: m.user.fullName,
          avatarUrl: m.user.avatarUrl,
          role: m.role as MemberRole,
          invitedAt: m.invitedAt.toISOString(),
          joinedAt: m.joinedAt?.toISOString() ?? null,
        })),
      };
    },
  );

  // -------------------------------------------------------------------------
  // POST /workspaces/:workspaceId/members/invite — invite a member by email
  // -------------------------------------------------------------------------
  app.post<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/members/invite',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      // Only OWNER / ADMIN can invite.
      await requireRole(workspaceId, userId, ['OWNER', 'ADMIN']);

      const parsed = inviteMemberSchema.safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(
          'Invalid invite data',
          parsed.error.issues as unknown as Record<string, unknown>[],
        );
      }

      const { email, role } = parsed.data;

      // Find the target user by email.
      const targetUser = await prisma.user.findUnique({ where: { email } });
      if (!targetUser) {
        throw notFound('No user found with that email address');
      }

      // Check if already a member.
      const existing = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: targetUser.id } },
      });
      if (existing) throw conflict('This user is already a member of the workspace');

      // Verify the workspace exists.
      const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
      if (!workspace) throw notFound('Workspace not found');

      // Generate an invite token (in production this would be emailed).
      const inviteToken = randomBytes(32).toString('hex');

      const membership = await prisma.workspaceMember.create({
        data: {
          workspaceId,
          userId: targetUser.id,
          role,
          joinedAt: new Date(),
        },
      });

      reply.status(201);
      return {
        id: membership.id,
        userId: targetUser.id,
        email: targetUser.email,
        role,
        inviteToken,
        message: 'Member invited successfully',
      };
    },
  );

  // -------------------------------------------------------------------------
  // PATCH /workspaces/:workspaceId/members/:userId — change member role
  // -------------------------------------------------------------------------
  app.patch<{ Params: { workspaceId: string; userId: string } }>(
    '/workspaces/:workspaceId/members/:userId',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { workspaceId, userId: targetUserId } = request.params;
      const callerId = request.user!.userId;

      // Only OWNER / ADMIN can change roles.
      await requireRole(workspaceId, callerId, ['OWNER', 'ADMIN']);

      const parsed = changeRoleSchema.safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(
          'Invalid role data',
          parsed.error.issues as unknown as Record<string, unknown>[],
        );
      }

      const { role } = parsed.data;

      // Find the target membership.
      const targetMembership = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      });
      if (!targetMembership) throw notFound('Member not found in this workspace');

      // Prevent demoting the last OWNER.
      if (targetMembership.role === 'OWNER' && role !== 'OWNER') {
        const ownerCount = await prisma.workspaceMember.count({
          where: { workspaceId, role: 'OWNER' },
        });
        if (ownerCount <= 1) {
          throw forbidden('Cannot change the role of the last owner');
        }
      }

      // Only an OWNER can assign the OWNER role.
      if (role === 'OWNER') {
        await requireRole(workspaceId, callerId, ['OWNER']);
      }

      const updated = await prisma.workspaceMember.update({
        where: { id: targetMembership.id },
        data: { role },
        include: { user: { select: { id: true, email: true, fullName: true } } },
      });

      return {
        id: updated.id,
        userId: updated.user.id,
        email: updated.user.email,
        fullName: updated.user.fullName,
        role: updated.role as MemberRole,
      };
    },
  );

  // -------------------------------------------------------------------------
  // DELETE /workspaces/:workspaceId/members/:userId — remove a member
  // -------------------------------------------------------------------------
  app.delete<{ Params: { workspaceId: string; userId: string } }>(
    '/workspaces/:workspaceId/members/:userId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { workspaceId, userId: targetUserId } = request.params;
      const callerId = request.user!.userId;

      // OWNER / ADMIN can remove members; any member can remove themselves.
      const isSelfRemoval = callerId === targetUserId;
      if (!isSelfRemoval) {
        await requireRole(workspaceId, callerId, ['OWNER', 'ADMIN']);
      }

      const targetMembership = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      });
      if (!targetMembership) throw notFound('Member not found in this workspace');

      // Prevent removing the last OWNER.
      if (targetMembership.role === 'OWNER') {
        const ownerCount = await prisma.workspaceMember.count({
          where: { workspaceId, role: 'OWNER' },
        });
        if (ownerCount <= 1) {
          throw forbidden('Cannot remove the last owner of a workspace');
        }
      }

      await prisma.workspaceMember.delete({ where: { id: targetMembership.id } });

      reply.status(204);
      return reply;
    },
  );

  // -------------------------------------------------------------------------
  // DELETE /workspaces/:workspaceId — delete a workspace (OWNER only)
  // -------------------------------------------------------------------------
  app.delete<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      await requireRole(workspaceId, userId, ['OWNER']);

      const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
      if (!workspace) throw notFound('Workspace not found');

      // Cascade deletes are configured at the schema level; Prisma cleans
      // up members, projects, sync jobs, snapshots, etc.
      await prisma.workspace.delete({ where: { id: workspaceId } });

      reply.status(204);
      return reply;
    },
  );
};

