import { z } from 'zod';

/**
 * Zod validation schemas for billing request bodies (§9.11).
 *
 * Used in route handlers to validate incoming JSON before it reaches the
 * billing service layer.
 */

/** Valid plan identifiers for upgrade/downgrade requests. */
export const TARGET_PLANS = ['FREE', 'PRO', 'TEAM', 'ENTERPRISE'] as const;

export const createCheckoutSessionSchema = z.object({
  targetPlan: z.enum(TARGET_PLANS, {
    errorMap: () => ({ message: 'targetPlan must be one of: FREE, PRO, TEAM, ENTERPRISE' }),
  }),
});

export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema>;
