import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { prisma } from '../src/db/prisma.js';
import { executeSync } from '../src/services/sync.service.js';
import { encrypt } from '../src/services/token-encryption.js';
import { setStorage } from '../src/services/storage/index.js';
import { LocalStorage } from '../src/services/storage/local-storage.js';
import { designSystemFile } from './parsing/fixtures.js';
import type { FigmaFileResponse } from '../src/services/parsing/figma-types.js';
import { fetchFigmaFileWithRefresh } from '../src/services/figma.service.js';

/**
 * Integration tests for the sync orchestration service (§6.3).
 * Requires PostgreSQL. Figma API is mocked — no network access needed.
 */

vi.mock('../src/services/figma.service.js', () => ({
  fetchFigmaFileWithRefresh: vi.fn(),
  fetchFigmaFile: vi.fn(),
  refreshFigmaToken: vi.fn(),
}));

let dbAvailable = false;
try {
  await prisma.$queryRaw`SELECT 1`;
  dbAvailable = true;
} catch {
  dbAvailable = false;
}

const STORAGE_DIR = join(tmpdir(), `designbridge-sync-test-${Date.now()}`);
const testTag = `sync_${Date.now()}`;

describe.skipIf(!dbAvailable)('executeSync', () => {
  let projectId: string;

  beforeAll(async () => {
    setStorage(new LocalStorage(STORAGE_DIR));
    vi.mocked(fetchFigmaFileWithRefresh).mockResolvedValue({
      file: designSystemFile as FigmaFileResponse,
      refreshedToken: undefined,
    });

    // Create base test data once (user → workspace → figma connection → project)
    const user = await prisma.user.create({
      data: {
        email: `test+${testTag}@example.com`,
        passwordHash: '$2a$12$dummyhashforintegrationtestonly',
        fullName: 'Sync Test User', emailVerified: true,
      },
    });
    const workspace = await prisma.workspace.create({
      data: {
        name: 'Sync Test WS', slug: `sync-test-${testTag}`, plan: 'FREE',
        members: { create: { userId: user.id, role: 'OWNER', joinedAt: new Date() } },
      },
    });
    await prisma.figmaConnection.create({
      data: {
        userId: user.id, figmaUserId: 'figma-test-user',
        accessToken: encrypt('test-access-token'),
        refreshToken: encrypt('test-refresh-token'),
        tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
      },
    });
    const project = await prisma.project.create({
      data: { workspaceId: workspace.id, name: 'Sync Test Project', figmaFileKey: 'testfile123' },
    });
    projectId = project.id;
  });

  afterAll(async () => {
    await prisma.syncJob.deleteMany({ where: { project: { workspace: { slug: { startsWith: 'sync-test-' } } } } });
    await prisma.designSnapshot.deleteMany({ where: { project: { workspace: { slug: { startsWith: 'sync-test-' } } } } });
    await prisma.project.deleteMany({ where: { workspace: { slug: { startsWith: 'sync-test-' } } } });
    await prisma.figmaConnection.deleteMany({ where: { user: { email: { startsWith: 'test+sync_' } } } });
    await prisma.workspaceMember.deleteMany({ where: { workspace: { slug: { startsWith: 'sync-test-' } } } });
    await prisma.workspace.deleteMany({ where: { slug: { startsWith: 'sync-test-' } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test+sync_' } } });
  });

  it('executes a full sync and creates a snapshot', async () => {
    const job = await prisma.syncJob.create({ data: { projectId, status: 'PENDING', triggeredBy: 'MANUAL' } });
    const result = await executeSync(job.id, projectId);

    expect(result.snapshotId).toBeDefined();
    expect(result.version).toBe(1);
    expect(result.tokenCount).toBeGreaterThan(0);
    expect(result.designJsonUrl).toContain('design.json');
    expect(result.designMdUrl).toContain('DESIGN.md');

    const snapshot = await prisma.designSnapshot.findUnique({ where: { id: result.snapshotId } });
    expect(snapshot).toBeDefined();
    expect(snapshot!.version).toBe(1);
    expect(snapshot!.checksum).toHaveLength(64); // SHA-256 hex

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    expect(project!.lastSyncedAt).not.toBeNull();
    expect(project!.figmaFileName).toBe('Test Design System');

    const jobStatus = await prisma.syncJob.findUnique({ where: { id: job.id } });
    expect(jobStatus!.status).toBe('COMPLETED');
  });

  it('increments version on subsequent syncs', async () => {
    const job2 = await prisma.syncJob.create({ data: { projectId, status: 'PENDING', triggeredBy: 'MANUAL' } });
    const result = await executeSync(job2.id, projectId);
    expect(result.version).toBe(2);
  });

  it('marks job as FAILED on error (no Figma connection)', async () => {
    const user2 = await prisma.user.create({
      data: { email: `test+${testTag}_nofg@example.com`, passwordHash: 'dummy', emailVerified: true },
    });
    const ws2 = await prisma.workspace.create({
      data: {
        name: 'No Figma WS', slug: `sync-nofg-${testTag}`, plan: 'FREE',
        members: { create: { userId: user2.id, role: 'OWNER', joinedAt: new Date() } },
      },
    });
    const proj2 = await prisma.project.create({
      data: { workspaceId: ws2.id, name: 'No Figma Project', figmaFileKey: 'nofg123' },
    });
    const jobFail = await prisma.syncJob.create({ data: { projectId: proj2.id, status: 'PENDING', triggeredBy: 'MANUAL' } });

    await expect(executeSync(jobFail.id, proj2.id)).rejects.toThrow();

    const job = await prisma.syncJob.findUnique({ where: { id: jobFail.id } });
    expect(job!.status).toBe('FAILED');
    expect(job!.errorMessage).toBeDefined();

    // Cleanup
    await prisma.syncJob.deleteMany({ where: { projectId: proj2.id } });
    await prisma.project.delete({ where: { id: proj2.id } });
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: ws2.id } });
    await prisma.workspace.delete({ where: { id: ws2.id } });
    await prisma.user.delete({ where: { id: user2.id } });
  });
});
