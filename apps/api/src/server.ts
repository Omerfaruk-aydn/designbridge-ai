import { buildApp } from './app.js';
import { env, SERVICE_NAME, APP_VERSION } from './config/env.js';
import { prisma } from './db/prisma.js';

/**
 * Process bootstrap: build the app, bind to the configured port, and wire
 * graceful shutdown so that in-flight requests drain and the Prisma client
 * disconnects cleanly on SIGINT/SIGTERM (container stop / Ctrl-C).
 */
async function start(): Promise<void> {
  const app = await buildApp();

  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
    app.log.info(
      { service: SERVICE_NAME, version: APP_VERSION, port: env.PORT, env: env.NODE_ENV },
      '🚀 %s v%s listening on :%d',
      SERVICE_NAME,
      APP_VERSION,
      env.PORT,
    );
  } catch (err) {
    app.log.error({ err }, 'Failed to start server');
    throw err;
  }

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'Received %s — shutting down gracefully', signal);
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
