import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { prisma } from '../db/prisma.js';
import { getBillingInfo, createCheckoutSession } from '../services/billing.service.js';
import { createCheckoutSessionSchema } from '../schemas/billing.schema.js';
import { badRequest, forbidden } from '../utils/errors.js';

/**
 * Billing routes (§9.11).
 *
 * All routes require authentication and workspace membership.
 *
 *  GET  /workspaces/:workspaceId/billing               → plan, status, usage
 *  POST /workspaces/:workspaceId/billing/checkout-session → create Stripe checkout
 */
export const billingRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // GET /workspaces/:workspaceId/billing
  app.get<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/billing',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      await verifyMembership(workspaceId, userId);
      return getBillingInfo(workspaceId);
    },
  );

  // POST /workspaces/:workspaceId/billing/checkout-session
  app.post<{ Params: { workspaceId: string } }>(
    '/workspaces/:workspaceId/billing/checkout-session',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { workspaceId } = request.params;
      const userId = request.user!.userId;

      await verifyMembership(workspaceId, userId);

      const parsed = createCheckoutSessionSchema.safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(
          'Invalid request body',
          parsed.error.issues as unknown as Record<string, unknown>[],
        );
      }

      const result = await createCheckoutSession(workspaceId, parsed.data, userId);
      return reply.status(201).send(result);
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
