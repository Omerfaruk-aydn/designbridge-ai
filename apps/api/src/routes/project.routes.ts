import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { prisma } from '../db/prisma.js';
import { parseFigmaFileKey } from '../services/figma-url.util.js';
import { createProjectSchema, updateProjectSchema } from '../schemas/project.schema.js';
import { badRequest, notFound, forbidden } from '../utils/errors.js';
import type {
  ProjectListResponse,
  ProjectSummary,
  CreateProjectResponse,
} from '@designbridge/shared-types';

/**
 * Project routes (§9.3).
 *
 * All routes require authentication. Workspace-scoped operations verify
 * that the authenticated user is a member of the workspace.
 */
export const projectRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // POST /workspaces/:workspaceId/projects
  app.post<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/projects',
    { preHandler: [app.authenticate] },
    async (request, reply): Promise<CreateProjectResponse> => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      // Verify workspace membership
      await verifyMembership(workspaceId, userId);

      const parsed = createProjectSchema.safeParse(request.body);
      if (!parsed.success) throw badRequest('Invalid project data', parsed.error.issues as unknown as Record<string, unknown>[]);

      const figmaFileKey = parseFigmaFileKey(parsed.data.figmaFileUrl);

      // Check for duplicate (workspaceId + figmaFileKey is unique)
      const existing = await prisma.project.findUnique({
        where: { workspaceId_figmaFileKey: { workspaceId, figmaFileKey } },
      });
      if (existing) throw badRequest('A project with this Figma file already exists in this workspace');

      const project = await prisma.project.create({
        data: {
          workspaceId,
          name: parsed.data.name,
          figmaFileKey,
        },
      });

      reply.status(201);
      return { id: project.id, figmaFileKey: project.figmaFileKey };
    },
  );

  // GET /workspaces/:workspaceId/projects
  app.get<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/projects',
    { preHandler: [app.authenticate] },
    async (request): Promise<ProjectListResponse> => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;
      await verifyMembership(workspaceId, userId);

      const projects = await prisma.project.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      });

      const summaries: ProjectSummary[] = projects.map((p) => ({
        id: p.id,
        name: p.name,
        figmaFileKey: p.figmaFileKey,
        lastSyncedAt: p.lastSyncedAt?.toISOString() ?? null,
      }));

      return { projects: summaries };
    },
  );

  // GET /projects/:projectId
  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { projectId } = request.params;
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { designSnapshots: { orderBy: { version: 'desc' }, take: 1 } },
      });
      if (!project) throw notFound('Project not found');

      // Verify the user has access (is a member of the project's workspace)
      await verifyMembership(project.workspaceId, request.user!.userId);

      const latestSnapshot = project.designSnapshots[0];
      return {
        id: project.id,
        name: project.name,
        figmaFileKey: project.figmaFileKey,
        figmaFileName: project.figmaFileName,
        lastSyncedAt: project.lastSyncedAt?.toISOString() ?? null,
        latestSnapshot: latestSnapshot
          ? {
              version: latestSnapshot.version,
              createdAt: latestSnapshot.createdAt.toISOString(),
              tokenCount: latestSnapshot.tokenCount,
            }
          : null,
      };
    },
  );

  // PATCH /projects/:projectId
  app.patch<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { projectId } = request.params;
      const parsed = updateProjectSchema.safeParse(request.body);
      if (!parsed.success) throw badRequest('Invalid update data', parsed.error.issues as unknown as Record<string, unknown>[]);

      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (!project) throw notFound('Project not found');
      await verifyMembership(project.workspaceId, request.user!.userId);

      const updated = await prisma.project.update({
        where: { id: projectId },
        data: parsed.data,
      });
      return { id: updated.id, name: updated.name, figmaFileKey: updated.figmaFileKey };
    },
  );

  // DELETE /projects/:projectId
  app.delete<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { projectId } = request.params;
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (!project) throw notFound('Project not found');
      await verifyMembership(project.workspaceId, request.user!.userId);

      await prisma.project.delete({ where: { id: projectId } });
      reply.status(204);
      return reply;
    },
  );
};

/** Verify that the user is a member of the workspace. */
async function verifyMembership(workspaceId: string, userId: string): Promise<void> {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  if (!membership) throw forbidden('You do not have access to this workspace');
}
