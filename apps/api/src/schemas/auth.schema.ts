import { z } from 'zod';

/**
 * Zod validation schemas for auth request bodies.
 *
 * Used in route handlers to validate incoming JSON before it reaches the
 * service layer. This provides clear, field-level error messages that the
 * error-handler plugin surfaces as `ApiErrorResponse.details`.
 */

/** Password must be 8–128 chars, with at least one letter and one number. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  email: z.string().email('Invalid email address').max(254),
  password: passwordSchema,
  fullName: z.string().min(1, 'Full name is required').max(100),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').max(254),
  password: z.string().min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
