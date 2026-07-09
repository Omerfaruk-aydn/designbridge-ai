import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { prisma } from '../db/prisma.js';
import { syncSchema } from '../schemas/project.schema.js';
import { notFound, forbidden } from '../utils/errors.js';
import { getQueue } from '../services/queue/index.js';
import { getStorage } from '../services/storage/index.js';
import { registerSyncHandler } from '../services/sync.service.js';
import type {
  SyncResponse,
  SyncJobResponse,
  SnapshotListResponse,
  SnapshotSummary,
  LatestSnapshotResponse,
} from '@designbridge/shared-types';

/**
 * Sync & snapshot routes (§9.4).
 *
 * POST /projects/:projectId/sync   — enqueue a sync job (202 Accepted)
 * GET  /sync-jobs/:jobId           — poll job status
 * GET  /projects/:projectId/snapshots        — list all snapshots
 * GET  /projects/:projectId/snapshots/latest — get latest snapshot content
 */
export const syncRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Register the sync handler on the queue so jobs get processed.
  await registerSyncHandler();

  // POST /projects/:projectId/sync
  app.post<{ Params: { projectId: string } }>(
    '/projects/:projectId/sync',
    { preHandler: [app.authenticate] },
    async (request, reply): Promise<SyncResponse> => {
      const { projectId } = request.params;
      const userId = request.user!.userId;

      const parsed = syncSchema.safeParse(request.body ?? {});
      if (!parsed.success) throw forbidden('Invalid sync request');

      // Verify project exists and user has access
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (!project) throw notFound('Project not found');
      await verifyProjectAccess(project.workspaceId, userId);

      // Create sync job record
      const job = await prisma.syncJob.create({
        data: { projectId, status: 'PENDING', triggeredBy: 'MANUAL' },
      });

      // Enqueue for processing
      const queue = getQueue();
      await queue.enqueueSync({ jobId: job.id, projectId });

      reply.status(202);
      return { jobId: job.id, status: 'PENDING' };
    },
  );

  // GET /sync-jobs/:jobId
  app.get<{ Params: { jobId: string } }>(
    '/sync-jobs/:jobId',
    { preHandler: [app.authenticate] },
    async (request): Promise<SyncJobResponse> => {
      const { jobId } = request.params;
      const job = await prisma.syncJob.findUnique({ where: { id: jobId } });
      if (!job) throw notFound('Sync job not found');

      // Verify access via the job's project
      const project = await prisma.project.findUnique({ where: { id: job.projectId } });
      if (!project) throw notFound('Project not found');
      await verifyProjectAccess(project.workspaceId, request.user!.userId);

      return {
        id: job.id,
        status: job.status,
        startedAt: job.startedAt?.toISOString() ?? null,
        completedAt: job.completedAt?.toISOString() ?? null,
        errorMessage: job.errorMessage,
      };
    },
  );

  // GET /projects/:projectId/snapshots
  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/snapshots',
    { preHandler: [app.authenticate] },
    async (request): Promise<SnapshotListResponse> => {
      const { projectId } = request.params;
      await verifyProject(request, projectId);

      const snapshots = await prisma.designSnapshot.findMany({
        where: { projectId },
        orderBy: { version: 'desc' },
      });

      const summaries: SnapshotSummary[] = snapshots.map((s) => ({
        version: s.version,
        createdAt: s.createdAt.toISOString(),
        tokenCount: s.tokenCount,
      }));

      return { snapshots: summaries };
    },
  );

  // GET /projects/:projectId/snapshots/latest
  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/snapshots/latest',
    { preHandler: [app.authenticate] },
    async (request): Promise<LatestSnapshotResponse> => {
      const { projectId } = request.params;
      await verifyProject(request, projectId);

      const latest = await prisma.designSnapshot.findFirst({
        where: { projectId },
        orderBy: { version: 'desc' },
      });
      if (!latest) throw notFound('No snapshots found for this project');

      // Download design.json from storage
      const storage = getStorage();
      const jsonKey = `projects/${projectId}/v${latest.version}/design.json`;
      const mdKey = `projects/${projectId}/v${latest.version}/DESIGN.md`;
      const designJson = await storage.downloadJson(jsonKey);
      const designMd = await storage.downloadText(mdKey);

      return {
        version: latest.version,
        designJson,
        designMd,
        tokenCount: latest.tokenCount,
      };
    },
  );
};

/** Verify that the project exists and the user has workspace access. */
async function verifyProject(
  request: { params: { projectId: string }; user?: { userId: string } },
  projectId: string,
): Promise<void> {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw notFound('Project not found');
  await verifyProjectAccess(project.workspaceId, request.user!.userId);
}

/** Verify workspace membership for project access. */
async function verifyProjectAccess(workspaceId: string, userId: string): Promise<void> {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  if (!membership) throw forbidden('You do not have access to this project');
}
