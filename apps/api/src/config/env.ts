import { z } from 'zod';

/**
 * Application environment configuration.
 *
 * Validated once at startup with Zod so that missing/invalid config fails
 * fast instead of producing confusing runtime errors deeper in the stack.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // --- JWT & Encryption (§13.1, §13.3) ---
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  TOKEN_ENCRYPTION_KEY: z.string().min(1, 'TOKEN_ENCRYPTION_KEY is required'),

  // --- OAuth: GitHub (§9.1) ---
  GITHUB_OAUTH_CLIENT_ID: z.string().optional(),
  GITHUB_OAUTH_CLIENT_SECRET: z.string().optional(),
  GITHUB_OAUTH_REDIRECT_URI: z
    .string()
    .url()
    .default('http://localhost:3001/v1/auth/oauth/github/callback'),

  // --- OAuth: Figma (§9.1, §13.3) ---
  FIGMA_OAUTH_CLIENT_ID: z.string().optional(),
  FIGMA_OAUTH_CLIENT_SECRET: z.string().optional(),
  FIGMA_OAUTH_REDIRECT_URI: z
    .string()
    .url()
    .default('http://localhost:3001/v1/auth/oauth/figma/callback'),

  // --- Frontend redirect after OAuth completion ---
  OAUTH_FRONTEND_REDIRECT_URL: z.string().url().default('http://localhost:3000'),

  // --- Redis (BullMQ queue, §6.2) ---
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // --- S3 / Cloudflare R2 storage (§7.4) ---
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().optional(), // R2 endpoint for S3-compatible API
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  STORAGE_LOCAL_DIR: z.string().optional(), // local storage base dir (dev/test)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration. See errors above.');
}

export type Env = z.infer<typeof envSchema>;

export const env: Env = parsed.data;

export const LOG_LEVEL = env.LOG_LEVEL;
export const isTest = env.NODE_ENV === 'test';
export const isProduction = env.NODE_ENV === 'production';
export const isDevelopment = env.NODE_ENV === 'development';

/** Package version, read from package.json at build time via process.env override is not used here. */
export const APP_VERSION = process.env.npm_package_version ?? '0.1.0';
export const SERVICE_NAME = 'designbridge-api';

// --- Auth token lifetimes (§13.1) ---
/** Access token TTL in seconds (15 minutes). */
export const ACCESS_TOKEN_TTL = 15 * 60;
/** Refresh token TTL in days (30 days). */
export const REFRESH_TOKEN_TTL_DAYS = 30;
/** Refresh token TTL in seconds. */
export const REFRESH_TOKEN_TTL = REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
/** bcrypt cost factor (§13.1 — "cost factor 12+"). */
export const BCRYPT_COST = 12;
