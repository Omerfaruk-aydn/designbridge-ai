import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';

import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { API_BASE_PATH } from '@designbridge/shared-types';

/**
 * Integration tests for workspace & member management (§9.2).
 *
 * These require a running PostgreSQL database. If the DB is unreachable,
 * the entire suite is skipped gracefully via `describe.skipIf`.
 */

// Check DB availability at module load time.
let dbAvailable = false;
try {
  await prisma.$queryRaw`SELECT 1`;
  dbAvailable = true;
} catch {
  dbAvailable = false;
}

let emailCounter = 0;
function testEmail(): string {
  emailCounter += 1;
  return `test+ws${Date.now()}_${emailCounter}@example.com`;
}

async function registerAndLogin(
  app: FastifyInstance,
  email: string,
): Promise<{ accessToken: string; userId: string }> {
  await app.inject({
    method: 'POST',
    url: `${API_BASE_PATH}/auth/register`,
    payload: { email, password: 'SecurePass123', fullName: 'WS Test User' },
  });
  const loginRes = await app.inject({
    method: 'POST',
    url: `${API_BASE_PATH}/auth/login`,
    payload: { email, password: 'SecurePass123' },
  });
  const body = loginRes.json();
  return { accessToken: body.accessToken, userId: body.user.id };
}

async function cleanupTestData(): Promise<void> {
  // Clean up in dependency order. Workspace delete cascades to members.
  await prisma.workspace.deleteMany({
    where: { members: { some: { user: { email: { startsWith: 'test+ws' } } } } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'test+ws' } },
  });
}

const WS = `${API_BASE_PATH}/workspaces`;

describe.skipIf(!dbAvailable)('POST /v1/workspaces — create workspace', () => {
  let app: FastifyInstance;
  let accessToken: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    const email = testEmail();
    ({ accessToken } = await registerAndLogin(app, email));
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('creates a workspace and returns id + slug', async () => {
    const res = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: 'My Team Workspace' },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(typeof body.id).toBe('string');
    expect(typeof body.slug).toBe('string');
    expect(body.slug).toMatch(/^my-team-workspace-[0-9a-f]{6}$/);
  });

  it('rejects empty name with 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: '' },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('BAD_REQUEST');
  });

  it('rejects unauthenticated with 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: WS,
      payload: { name: 'No Auth WS' },
    });

    expect(res.statusCode).toBe(401);
  });
});

describe.skipIf(!dbAvailable)('GET /v1/workspaces — list workspaces', () => {
  let app: FastifyInstance;
  let accessToken: string;
  let workspaceId: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    const email = testEmail();
    ({ accessToken } = await registerAndLogin(app, email));

    const res = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: 'List Test WS' },
    });
    workspaceId = res.json().id;
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('lists workspaces for the authenticated user', async () => {
    const res = await app.inject({
      method: 'GET',
      url: WS,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.workspaces).toBeInstanceOf(Array);
    expect(body.workspaces.length).toBeGreaterThanOrEqual(1);

    const ws = body.workspaces.find((w: { id: string }) => w.id === workspaceId);
    expect(ws).toBeDefined();
  });

describe.skipIf(!dbAvailable)('Workspace details & members', () => {
  let app: FastifyInstance;
  let ownerToken: string;
  let _ownerId: string;
  let memberToken: string;
  let _memberId: string;
  let workspaceId: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });

    // Owner
    const ownerEmail = testEmail();
    ({ accessToken: ownerToken, userId: _ownerId } = await registerAndLogin(app, ownerEmail));

    // Create workspace
    const wsRes = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { name: 'Member Test WS' },
    });
    workspaceId = wsRes.json().id;

    // Second user (will be invited as DEVELOPER)
    const memberEmail = testEmail();
    ({ accessToken: memberToken, userId: _memberId } = await registerAndLogin(app, memberEmail));
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('gets workspace details', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `${WS}/${workspaceId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe(workspaceId);
    expect(body.name).toBe('Member Test WS');
    expect(body.memberCount).toBe(1);
    expect(body.projectCount).toBe(0);
  });

  it('rejects non-member from workspace details', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `${WS}/${workspaceId}`,
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('invites a new member', async () => {
    const memberEmail = testEmail();
    const { userId: newUserId } = await registerAndLogin(app, memberEmail);

    const res = await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: memberEmail, role: 'DEVELOPER' },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.userId).toBe(newUserId);
    expect(body.role).toBe('DEVELOPER');
    expect(typeof body.inviteToken).toBe('string');
  });

  it('rejects invite with non-OWNER/ADMIN role', async () => {
    // First invite the member so they can attempt to invite
    await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: testEmail(), role: 'DEVELOPER' },
    });

    // Now try inviting as the member (DEVELOPER role)
    const anotherEmail = testEmail();
    await registerAndLogin(app, anotherEmail);

    const res = await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${memberToken}` },
      payload: { email: anotherEmail, role: 'DEVELOPER' },
    });

    expect(res.statusCode).toBe(403);
  });

  it('lists workspace members', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `${WS}/${workspaceId}/members`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.members).toBeInstanceOf(Array);
    expect(body.members.length).toBeGreaterThanOrEqual(2); // OWNER + at least 1 invite
    expect(body.members[0].role).toBe('OWNER');
  });
});
});

describe.skipIf(!dbAvailable)('Role change, member removal & workspace deletion', () => {
  let app: FastifyInstance;
  let ownerToken: string;
  let memberToken: string;
  let memberUserId: string;
  let workspaceId: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });

    // Owner
    const ownerEmail = testEmail();
    ({ accessToken: ownerToken } = await registerAndLogin(app, ownerEmail));

    // Create workspace
    const wsRes = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { name: 'Role Mgmt WS' },
    });
    workspaceId = wsRes.json().id;

    // Second user as member
    const memberEmail = testEmail();
    const reg = await registerAndLogin(app, memberEmail);
    memberToken = reg.accessToken;
    memberUserId = reg.userId;

    // Owner invites the second user as DEVELOPER
    await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: memberEmail, role: 'DEVELOPER' },
    });
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it('changes a member role (DEVELOPER → ADMIN)', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `${WS}/${workspaceId}/members/${memberUserId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { role: 'ADMIN' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().role).toBe('ADMIN');
  });

  it('rejects role change by non-OWNER/ADMIN', async () => {
    // Third user as plain DEVELOPER
    const thirdEmail = testEmail();
    const { accessToken: thirdToken } = await registerAndLogin(app, thirdEmail);

    await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: thirdEmail, role: 'DEVELOPER' },
    });

    // Try to change the owner's role as DEVELOPER
    const res = await app.inject({
      method: 'PATCH',
      url: `${WS}/${workspaceId}/members/${memberUserId}`,
      headers: { authorization: `Bearer ${thirdToken}` },
      payload: { role: 'VIEWER' },
    });

    expect(res.statusCode).toBe(403);
  });

  it('removes a member', async () => {
    const thirdEmail = testEmail();
    const { userId: removableId } = await registerAndLogin(app, thirdEmail);

    await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: thirdEmail, role: 'VIEWER' },
    });

    const res = await app.inject({
      method: 'DELETE',
      url: `${WS}/${workspaceId}/members/${removableId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('allows self-removal (leave workspace)', async () => {
    const leaverEmail = testEmail();
    const { accessToken: leaverToken, userId: leaverId } = await registerAndLogin(app, leaverEmail);

    await app.inject({
      method: 'POST',
      url: `${WS}/${workspaceId}/members/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: leaverEmail, role: 'DEVELOPER' },
    });

    const res = await app.inject({
      method: 'DELETE',
      url: `${WS}/${workspaceId}/members/${leaverId}`,
      headers: { authorization: `Bearer ${leaverToken}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('deletes workspace as OWNER', async () => {
    // Create a fresh workspace just for deletion
    const delWsRes = await app.inject({
      method: 'POST',
      url: WS,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { name: 'Delete Me WS' },
    });
    const delWsId = delWsRes.json().id;

    const res = await app.inject({
      method: 'DELETE',
      url: `${WS}/${delWsId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('rejects workspace deletion by non-OWNER', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `${WS}/${workspaceId}`,
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(res.statusCode).toBe(403);
  });
});



