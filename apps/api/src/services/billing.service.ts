import { prisma } from '../db/prisma.js';
import { notFound } from '../utils/errors.js';
import type { Plan } from '@designbridge/shared-types';
import type { SubscriptionStatus } from '@prisma/client';
import type { CreateCheckoutSessionInput } from '../schemas/billing.schema.js';

// ---------------------------------------------------------------------------
// Plan limits
// ---------------------------------------------------------------------------

export interface PlanLimits {
  monthlySyncs: number | null;
  teamMembers: number | null;
  webhookSync: boolean;
  mcpAccess: boolean;
  ciGovernance: boolean;
}

const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  FREE: { monthlySyncs: 100, teamMembers: 1, webhookSync: false, mcpAccess: true, ciGovernance: false },
  PRO: { monthlySyncs: 1_000, teamMembers: 1, webhookSync: true, mcpAccess: true, ciGovernance: false },
  TEAM: { monthlySyncs: 5_000, teamMembers: null, webhookSync: true, mcpAccess: true, ciGovernance: true },
  ENTERPRISE: { monthlySyncs: null, teamMembers: null, webhookSync: true, mcpAccess: true, ciGovernance: true },
};

// ---------------------------------------------------------------------------
// Billing info query
// ---------------------------------------------------------------------------

export interface BillingInfo {
  workspaceId: string;
  plan: Plan;
  status: SubscriptionStatus | 'NO_SUBSCRIPTION';
  currentPeriodEnd: string | null;
  limits: PlanLimits;
  usage: { syncsUsed: number; apiCallsUsed: number; mcpCallsUsed: number };
}

export async function getBillingInfo(workspaceId: string): Promise<BillingInfo> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { subscription: true },
  });
  if (!workspace) throw notFound('Workspace not found');

  const limits = PLAN_LIMITS[workspace.plan as Plan];
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const usageCounter = await prisma.usageCounter.findUnique({
    where: { workspaceId_periodStart: { workspaceId, periodStart } },
  });

  return {
    workspaceId,
    plan: workspace.plan as Plan,
    status: workspace.subscription?.status ?? 'NO_SUBSCRIPTION',
    currentPeriodEnd: workspace.subscription?.currentPeriodEnd?.toISOString() ?? null,
    limits,
    usage: {
      syncsUsed: usageCounter?.syncCount ?? 0,
      apiCallsUsed: usageCounter?.apiCallCount ?? 0,
      mcpCallsUsed: usageCounter?.mcpCallCount ?? 0,
    },
  };
}

// ---------------------------------------------------------------------------
// Checkout session (TODO: Stripe SDK integration)
// ---------------------------------------------------------------------------

export interface CheckoutSessionResult {
  url: string;
  sessionId: string;
}

/**
 * Create a Stripe Checkout Session to change a workspace plan.
 *
 * **STRIPE INTEGRATION TODO:**
 * When STRIPE_SECRET_KEY is configured, replace the mock with real SDK:
 * ```ts
 * import Stripe from 'stripe';
 * const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
 *
 * // 1. Ensure customer
 * let cusId = workspace.subscription?.stripeCustomerId;
 * if (!cusId) { const c = await stripe.customers.create({ metadata: { wsId } }); cusId = c.id; }
 *
 * // 2. Look up price
 * const priceId = { PRO: env.STRIPE_PRICE_PRO, ... }[targetPlan];
 *
 * // 3. Create session
 * const session = await stripe.checkout.sessions.create({
 *   customer: cusId, mode: 'subscription',
 *   line_items: [{ price: priceId, quantity: 1 }],
 *   success_url: `${env.APP_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
 *   cancel_url: `${env.APP_URL}/billing/cancel`,
 *   metadata: { workspaceId, targetPlan },
 * });
 * return { url: session.url!, sessionId: session.id };
 * ```
 */
export async function createCheckoutSession(
  workspaceId: string,
  input: CreateCheckoutSessionInput,
  _userId: string,
): Promise<CheckoutSessionResult> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { subscription: true },
  });
  if (!workspace) throw notFound('Workspace not found');

  const { targetPlan } = input;

  if (workspace.plan === targetPlan && workspace.subscription?.status === 'ACTIVE') {
    throw Object.assign(new Error(`Already on ${targetPlan} plan`), { statusCode: 409 });
  }

  // Downgrade to FREE inline
  if (targetPlan === 'FREE') {
    // TODO: Stripe — await stripe.subscriptions.update(subId, { cancel_at_period_end: true });
    await prisma.workspace.update({ where: { id: workspaceId }, data: { plan: 'FREE' } });
    if (workspace.subscription) {
      await prisma.subscription.update({
        where: { workspaceId },
        data: { status: 'CANCELED' },
      });
    }
    return { url: '', sessionId: 'inline-downgrade' };
  }

  // MOCK checkout (replace with Stripe SDK block above)
  const mockSessionId = `cs_mock_${Date.now()}_${workspaceId.slice(0, 8)}`;
  const mockCusId = workspace.subscription?.stripeCustomerId ?? `cus_mock_${workspaceId.slice(0, 8)}`;

  await prisma.subscription.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      stripeCustomerId: mockCusId,
      stripeSubscriptionId: `sub_mock_${targetPlan.toLowerCase()}`,
      status: 'TRIALING',
      currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    update: {
      stripeCustomerId: mockCusId,
      stripeSubscriptionId: `sub_mock_${targetPlan.toLowerCase()}`,
      status: 'TRIALING',
      currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  return { url: `/billing/success?session_id=${mockSessionId}`, sessionId: mockSessionId };
}

// ---------------------------------------------------------------------------
// Stripe webhook event processing
// ---------------------------------------------------------------------------

export type StripeEventType =
  | 'checkout.session.completed'
  | 'customer.subscription.updated'
  | 'customer.subscription.deleted'
  | 'invoice.payment_succeeded'
  | 'invoice.payment_failed';

export interface StripeWebhookEvent {
  type: StripeEventType;
  data: { object: Record<string, unknown> };
}

/**
 * Process a Stripe webhook event.
 *
 * **STRIPE INTEGRATION TODO:** Verify signature before calling:
 * ```ts
 * const event = stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET);
 * await handleStripeWebhook(event);
 * ```
 */
export async function handleStripeWebhook(event: StripeWebhookEvent): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
      await handleCheckoutCompleted(event.data.object);
      break;
    case 'customer.subscription.updated':
      await handleSubscriptionUpdated(event.data.object);
      break;
    case 'customer.subscription.deleted':
      await handleSubscriptionDeleted(event.data.object);
      break;
    case 'invoice.payment_failed':
      await handlePaymentFailed(event.data.object);
      break;
  }
}

async function handleCheckoutCompleted(obj: Record<string, unknown>): Promise<void> {
  const meta = (obj.metadata as Record<string, string> | undefined) ?? {};
  const wsId = meta.workspaceId;
  if (!wsId) return;

  const subId = obj.subscription as string | undefined;
  const cusId = obj.customer as string | undefined;
  const targetPlan = meta.targetPlan;

  await prisma.$transaction(async (tx) => {
    await tx.subscription.upsert({
      where: { workspaceId: wsId },
      create: {
        workspaceId: wsId,
        stripeCustomerId: cusId ?? `cus_${wsId}`,
        stripeSubscriptionId: subId ?? null,
        status: 'ACTIVE',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      update: {
        stripeCustomerId: cusId ?? undefined,
        stripeSubscriptionId: subId ?? undefined,
        status: 'ACTIVE',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    if (targetPlan) {
      await tx.workspace.update({
        where: { id: wsId },
        data: { plan: targetPlan as Plan },
      });
    }
  });
}

async function handleSubscriptionUpdated(obj: Record<string, unknown>): Promise<void> {
  const subId = obj.id as string | undefined;
  if (!subId) return;
  const status = mapStripeStatus(obj.status as string | undefined);
  const periodEnd = obj.current_period_end
    ? new Date((obj.current_period_end as number) * 1000)
    : undefined;
  await prisma.subscription.updateMany({
    where: { stripeSubscriptionId: subId },
    data: { status, ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}) },
  });
}

async function handleSubscriptionDeleted(obj: Record<string, unknown>): Promise<void> {
  const subId = obj.id as string | undefined;
  if (!subId) return;
  const sub = await prisma.subscription.findFirst({ where: { stripeSubscriptionId: subId } });
  if (!sub) return;
  await prisma.$transaction([
    prisma.subscription.update({ where: { id: sub.id }, data: { status: 'CANCELED' } }),
    prisma.workspace.update({ where: { id: sub.workspaceId }, data: { plan: 'FREE' } }),
  ]);
}

async function handlePaymentFailed(_obj: Record<string, unknown>): Promise<void> {
  // subscription.updated handles PAST_DUE transition.
}

function mapStripeStatus(s: string | undefined): SubscriptionStatus {
  switch (s) {
    case 'active': case 'trialing': return 'ACTIVE';
    case 'past_due': case 'unpaid': return 'PAST_DUE';
    case 'canceled': case 'incomplete_expired': return 'CANCELED';
    default: return 'ACTIVE';
  }
}