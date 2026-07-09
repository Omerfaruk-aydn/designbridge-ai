import { createHash } from 'node:crypto';

import { prisma } from '../db/prisma.js';
import { decrypt, encrypt } from './token-encryption.js';
import { fetchFigmaFileWithRefresh } from './figma.service.js';
import { buildDesignDocument } from './parsing/design-doc-builder.js';
import { renderDesignMd } from './parsing/design-md-renderer.js';
import { getStorage } from './storage/index.js';

/**
 * Sync orchestration service (§6.3 — "Kullanıcı Sync Başlattığında Ne Olur?").
 *
 * Coordinates the full sync pipeline:
 *  1. Read project + FigmaConnection (encrypted tokens) from DB.
 *  2. Decrypt tokens → fetch file from Figma API (with auto-refresh).
 *  3. Parse → build DesignDocument → render DESIGN.md.
 *  4. Upload both to storage (S3/R2 or local).
 *  5. Persist DesignSnapshot (version, paths, checksum, token count).
 *  6. Update Project.lastSyncedAt + SyncJob status.
 *
 * This function is called by the queue worker (in-memory or BullMQ).
 */

export interface SyncResult {
  snapshotId: string;
  version: number;
  tokenCount: number;
  designJsonUrl: string;
  designMdUrl: string;
}

/**
 * Execute a full sync for a project.
 *
 * @param jobId     The SyncJob ID (for status updates).
 * @param projectId The Project ID to sync.
 * @returns         Sync result with snapshot details.
 * @throws          If the project has no Figma connection or the API fails.
 */
export async function executeSync(jobId: string, projectId: string): Promise<SyncResult> {
  // 1. Mark job as RUNNING
  await prisma.syncJob.update({
    where: { id: jobId },
    data: { status: 'RUNNING', startedAt: new Date() },
  });

  try {
    const result = await doSync(projectId);

    // 6b. Mark job as COMPLETED
    await prisma.syncJob.update({
      where: { id: jobId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });

    return result;
  } catch (err) {
    // Mark job as FAILED with error message
    const errorMessage = err instanceof Error ? err.message : String(err);
    await prisma.syncJob.update({
      where: { id: jobId },
      data: { status: 'FAILED', completedAt: new Date(), errorMessage },
    });
    throw err;
  }
}

/** Internal: the actual sync pipeline (without job status management). */
async function doSync(projectId: string): Promise<SyncResult> {
  // 1. Read project
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { workspace: { include: { members: true } } },
  });
  if (!project) throw new Error(`Project not found: ${projectId}`);

  // 2. Find the workspace owner's FigmaConnection
  const ownerMember = project.workspace.members.find((m) => m.role === 'OWNER')
    ?? project.workspace.members[0];
  if (!ownerMember) throw new Error('No workspace member found for Figma connection');

  const figmaConn = await prisma.figmaConnection.findUnique({
    where: { userId: ownerMember.userId },
  });
  if (!figmaConn) throw new Error('No Figma connection found — connect Figma first');

  // 3. Decrypt tokens → fetch from Figma API
  const accessToken = decrypt(figmaConn.accessToken);
  const refreshToken = decrypt(figmaConn.refreshToken);

  const { file, refreshedToken } = await fetchFigmaFileWithRefresh(
    project.figmaFileKey,
    accessToken,
    refreshToken,
  );

  // 3b. If token was refreshed, re-encrypt and persist
  if (refreshedToken) {
    await prisma.figmaConnection.update({
      where: { id: figmaConn.id },
      data: {
        accessToken: encrypt(refreshedToken.accessToken),
        refreshToken: encrypt(refreshedToken.refreshToken),
        tokenExpiresAt: refreshedToken.expiresAt,
      },
    });
  }

  // 4. Parse → build DesignDocument
  const nextVersion = await getNextVersion(projectId);
  const doc = buildDesignDocument({ fileResponse: file, version: nextVersion });
  doc.meta.figmaFileKey = project.figmaFileKey;

  // 5. Render DESIGN.md
  const designMd = renderDesignMd(doc);

  // 6. Upload to storage
  const storage = getStorage();
  const basePath = `projects/${projectId}/v${nextVersion}`;
  const jsonResult = await storage.uploadJson(`${basePath}/design.json`, doc);
  const mdResult = await storage.uploadText(`${basePath}/DESIGN.md`, designMd);

  // 7. Compute checksum (SHA-256 of serialized design.json)
  const checksum = createHash('sha256').update(JSON.stringify(doc)).digest('hex');

  // 8. Persist DesignSnapshot
  const snapshot = await prisma.designSnapshot.create({
    data: {
      projectId,
      version: nextVersion,
      designJsonUrl: jsonResult.url,
      designMdUrl: mdResult.url,
      tokenCount: doc.meta.approxTokenCount,
      checksum,
    },
  });

  // 9. Update Project.lastSyncedAt + fileName
  await prisma.project.update({
    where: { id: projectId },
    data: { lastSyncedAt: new Date(), figmaFileName: file.name },
  });

  return {
    snapshotId: snapshot.id,
    version: nextVersion,
    tokenCount: doc.meta.approxTokenCount,
    designJsonUrl: jsonResult.url,
    designMdUrl: mdResult.url,
  };
}

/** Get the next snapshot version for a project (monotonically increasing). */
async function getNextVersion(projectId: string): Promise<number> {
  const latest = await prisma.designSnapshot.findFirst({
    where: { projectId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return (latest?.version ?? 0) + 1;
}

/**
 * Register the sync handler on the queue service.
 * Called once at application startup (or test setup).
 */
export async function registerSyncHandler(): Promise<void> {
  const { getQueue } = await import('./queue/index.js');
  const queue = getQueue();
  queue.registerSyncHandler(async (payload) => {
    await executeSync(payload.jobId, payload.projectId);
  });
}
