import type { ApiError, ErrorCode } from '@portfolio/contract';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { z } from 'zod';
import { logError } from './log';

type Details = Pick<ApiError['error'], 'issues' | 'missing'>;

/** An error whose message is safe to show to the client. */
export class ApiFailure extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
    readonly details: Details = {},
  ) {
    super(message);
  }
}

export const unauthorized = () => new ApiFailure(401, 'unauthorized', 'Sign in first');
export const notFound = () => new ApiFailure(404, 'not_found', 'Not found');
export const slugTaken = () => new ApiFailure(409, 'slug_taken', 'This slug is already used');
export const versionConflict = () =>
  new ApiFailure(409, 'version_conflict', 'The content changed. Reload it and try again');
export const tooLarge = () => new ApiFailure(413, 'too_large', 'The request is too large');
export const invalidInput = (message: string) => new ApiFailure(400, 'invalid_input', message);

export function invalidSchema(error: z.ZodError): ApiFailure {
  const issues = error.issues
    .slice(0, 20)
    .map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
  return new ApiFailure(400, 'invalid_input', 'Some fields are not valid', { issues });
}

export function handleError(error: Error, c: Context): Response {
  if (error instanceof ApiFailure) {
    const body: ApiError = {
      error: { code: error.code, message: error.message, ...error.details },
    };
    return c.json(body, error.status);
  }
  if (error instanceof HTTPException && error.status < 500)
    return handleError(invalidInput('The request is not valid'), c);
  logError(`Unhandled error in ${c.req.method} ${c.req.path}`, error);
  return handleError(new ApiFailure(500, 'internal', 'Something went wrong'), c);
}
