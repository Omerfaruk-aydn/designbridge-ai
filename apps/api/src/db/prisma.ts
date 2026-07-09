import { PrismaClient } from '@prisma/client';

import { isProduction } from '../config/env.js';

/**
 * Prisma client singleton.
 *
 * In development we attach the client to `globalThis` so that Fastify's
 * hot-reload (tsx watch) does not create a new client (and exhaust the
 * connection pool) on every file change.
 */
const globalForPrisma = globalThis as unknown as {
  __prismaClient?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: isProduction ? ['error', 'warn'] : ['query', 'error', 'warn'],
  });
}

export const prisma: PrismaClient = globalForPrisma.__prismaClient ?? createPrismaClient();

if (!globalForPrisma.__prismaClient) {
  globalForPrisma.__prismaClient = prisma;
}
