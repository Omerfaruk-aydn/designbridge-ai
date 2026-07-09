import { randomUUID } from 'node:crypto';
import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

/**
 * Request-ID plugin (§13.6).
 *
 * Generates a unique `requestId` (UUID v4 via `crypto.randomUUID()`) for
 * every incoming request and attaches it to:
 *
 *  - `request.requestId`          — available to downstream handlers / services
 *  - the `X-Request-Id` response header — enables request tracing in logs
 *
 * If the client supplies an `X-Request-Id` header the plugin uses it
 * as-is, which allows distributed tracing across service boundaries.
 *
 * Registered globally and scoped via `fastify-plugin` so the decorator
 * is available in every route handler without re-registration.
 *
 * Example log output:
 *   {"level":"info","requestId":"d290f1ee-6c54-4b01-90e6-d701748f0851","msg":"request completed"}
 */

// --- Fastify type augmentation ---
declare module 'fastify' {
  interface FastifyRequest {
    requestId: string;
  }
}

const requestIdPluginImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Decorate every request with a requestId.
  app.decorateRequest('requestId', '');

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    // Respect an incoming tracing header if the caller sent one;
    // otherwise generate a fresh UUID v4.
    const incoming = request.headers['x-request-id'];
    const id: string =
      typeof incoming === 'string' && incoming.length > 0
        ? incoming
        : randomUUID();

    request.requestId = id;
    // Expose the id on the response so clients / load balancers can
    // correlate requests end-to-end.
    void reply.header('x-request-id', id);
  });
};

export const requestIdPlugin = fp(requestIdPluginImpl, {
  name: 'designbridge-request-id',
});
