/**
 * Lightweight HTTP error helper.
 *
 * Thrown from service/route code; the centralized error-handler plugin
 * (src/plugins/error-handler.ts) reads `statusCode` and maps it to the
 * standard `ApiErrorResponse` envelope (§9).
 */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    /** Optional Zod/field-level validation details surfaced in the response. */
    public readonly validation?: Record<string, unknown>[],
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (msg: string, validation?: Record<string, unknown>[]): HttpError =>
  new HttpError(400, msg, validation);
export const unauthorized = (msg: string): HttpError => new HttpError(401, msg);
export const forbidden = (msg: string): HttpError => new HttpError(403, msg);
export const notFound = (msg: string): HttpError => new HttpError(404, msg);
export const conflict = (msg: string): HttpError => new HttpError(409, msg);
export const tooManyRequests = (msg: string): HttpError => new HttpError(429, msg);
