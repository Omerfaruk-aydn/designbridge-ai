import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import type { ApiErrorResponse } from '@designbridge/shared-types';

/** Minimal shape of a Fastify error so we can narrow the `unknown` handler arg. */
interface FastifyError {
  statusCode?: number;
  message: string;
  validation?: unknown;
}

function asFastifyError(error: unknown): FastifyError {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return error as FastifyError;
  }
  return { message: String(error) };
}

/**
 * Centralized error handler plugin.
 *
 * Normalizes all thrown/returned errors into the standard ApiErrorResponse
 * envelope defined in §9, mapping Fastify's built-in error codes to our
 * ApiErrorCode vocabulary.
 */
const errorHandlerImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.setErrorHandler((rawError, request, reply) => {
    const error = asFastifyError(rawError);
    const statusCode = error.statusCode ?? 500;

    const codeMap: Record<number, ApiErrorResponse['error']['code']> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      429: 'RATE_LIMITED',
      502: 'FIGMA_API_ERROR',
      500: 'INTERNAL_ERROR',
    };

    const body: ApiErrorResponse = {
      error: {
        code: codeMap[statusCode] ?? 'INTERNAL_ERROR',
        message: statusCode >= 500 && statusCode !== 502 ? 'Internal server error' : error.message,
        details: error.validation
          ? (error.validation as unknown as Record<string, unknown>[])
          : undefined,
      },
    };

    app.log.error(
      { err: rawError, statusCode, requestId: request.requestId },
      'request error',
    );
    return reply.code(statusCode).send(body);
  });

  // Catch unhandled 404s (no matching route) and wrap them too.
  app.setNotFoundHandler((request, reply) => {
    const body: ApiErrorResponse = {
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    };
    app.log.warn(
      { requestId: request.requestId, url: request.url },
      'route not found',
    );
    return reply.code(404).send(body);
  });
};

export const errorHandlerPlugin = fp(errorHandlerImpl, { name: 'designbridge-error-handler' });
