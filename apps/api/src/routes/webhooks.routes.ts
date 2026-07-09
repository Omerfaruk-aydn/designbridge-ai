import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { prisma } from '../db/prisma.js';
import {
  handleStripeWebhook,
  type StripeWebhookEvent,
} from '../services/billing.service.js';
import { shouldProcessWebhook } from '../services/webhook-debounce.js';
import { getQueue } from '../services/queue/index.js';
import { badRequest } from '../utils/errors.js';

/**
 * Webhook routes (§13.4, §13.8).
 *
 * Public endpoints (no auth required) called by external services:
 *
 *  POST /webhooks/figma  → Figma file-update webhook
 *    - Verified via HMAC-SHA256 using the project's stored passcode.
 *    - 60-second debounce to prevent sync storms.
 *    - Enqueues a sync job for the matching project.
 *
 *  POST /webhooks/stripe → Stripe billing webhook
 *    - Signature verification via Stripe SDK (TODO: integrate Stripe SDK).
 *    - Processes subscription lifecycle events.
 */
export const webhookRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // -----------------------------------------------------------------------
  // POST /webhooks/figma
  // -----------------------------------------------------------------------
  app.post('/webhooks/figma', async (request, reply) => {
    const signature = request.headers['x-figma-webhook-signature'] as string | undefined;
    if (!signature) {
      throw badRequest('Missing X-Figma-Webhook-Signature header');
    }

    const rawBody =
      typeof request.body === 'string'
        ? request.body
        : JSON.stringify(request.body ?? {});

    const body = request.body as Record<string, unknown> | undefined;

    // Extract the file key from the Figma webhook payload.
    // Figma sends: { event_type, file_key, file_name, timestamp, triggered_by, ... }
    const fileKey = body?.file_key as string | undefined;
    if (!fileKey) {
      throw badRequest('Missing file_key in Figma webhook payload');
    }

    // Find all projects across all workspaces linked to this Figma file.
    const projects = await prisma.project.findMany({
      where: { figmaFileKey: fileKey },
    });

    if (projects.length === 0) {
      // No project tracks this file — acknowledge but skip processing.
      app.log.info({ fileKey }, 'Figma webhook received for untracked file');
      return reply.status(200).send({ received: true, tracked: false });
    }

    // Verify HMAC-SHA256 signature against each project's passcode.
    // At least one project must have a matching passcode.
    let verifiedProject = false;
    for (const project of projects) {
      if (!project.webhookPasscode) continue;

      const valid = verifyFigmaSignature(rawBody, signature, project.webhookPasscode);
      if (valid) {
        verifiedProject = true;

        // Debounce: skip if a webhook for this project was recently processed.
        if (!shouldProcessWebhook(project.id)) {
          app.log.info({ projectId: project.id }, 'Figma webhook skipped (debounce)');
          continue;
        }

        // Enqueue a sync job for this project.
        const job = await prisma.syncJob.create({
          data: {
            projectId: project.id,
            status: 'PENDING',
            triggeredBy: 'WEBHOOK',
          },
        });

        const queue = getQueue();
        await queue.enqueueSync({ jobId: job.id, projectId: project.id });

        app.log.info(
          { projectId: project.id, jobId: job.id, fileKey },
          'Figma webhook processed → sync job enqueued',
        );
      }
    }

    if (!verifiedProject) {
      app.log.warn({ fileKey }, 'Figma webhook signature verification failed');
      throw badRequest('Invalid webhook signature');
    }

    return reply.status(200).send({ received: true });
  });

  // -----------------------------------------------------------------------
  // POST /webhooks/stripe
  // -----------------------------------------------------------------------
  app.post('/webhooks/stripe', async (request, reply) => {
    // TODO: Stripe integration — verify signature before processing:
    //
    // const sig = request.headers['stripe-signature'] as string;
    // const rawBody = request.rawBody ?? JSON.stringify(request.body);
    // const event = stripe.webhooks.constructEvent(
    //   rawBody,
    //   sig,
    //   process.env.STRIPE_WEBHOOK_SECRET!,
    // );
    // await handleStripeWebhook(event as StripeWebhookEvent);
    //
    // For now we pass the body directly (mock/development mode).

    const body = request.body as StripeWebhookEvent | undefined;
    if (!body || !body.type) {
      throw badRequest('Invalid Stripe webhook payload');
    }

    await handleStripeWebhook(body);

    return reply.status(200).send({ received: true });
  });
};

// ---------------------------------------------------------------------------
// HMAC-SHA256 verification for Figma webhooks (§13.4)
// ---------------------------------------------------------------------------

/**
 * Verify a Figma webhook payload against the stored passcode.
 *
 * Figma signs each webhook with HMAC-SHA256 using the passcode as the key.
 * The signature is sent in the `X-Figma-Webhook-Signature` header.
 *
 * Uses `timingSafeEqual` to prevent timing attacks against the comparison.
 */
function verifyFigmaSignature(
  rawBody: string,
  signature: string,
  passcode: string,
): boolean {
  try {
    const computed = createHmac('sha256', passcode).update(rawBody).digest('hex');
    return timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
  } catch {
    return false;
  }
}
