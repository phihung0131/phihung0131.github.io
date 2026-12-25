import { createMiddleware } from 'hono/factory';
import { type AppEnv, isLocalOrigin, isLocalRequest } from '../env';
import { secretsMatch } from '../lib/crypto';
import { ApiFailure, unauthorized } from '../lib/errors';
import { findSession } from './sessions';

const MIN_BUILD_TOKEN_LENGTH = 32;
const SAFE_METHODS = ['GET', 'HEAD'];

const forbidden = () => new ApiFailure(403, 'forbidden', 'The request was refused');

/** Requires a session on every request, plus our own origin and the session's token on writes. */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const session = await findSession(c);
  if (!session) throw unauthorized();
  if (!SAFE_METHODS.includes(c.req.method)) {
    const origin = c.req.header('Origin') ?? '';
    const ownOrigin =
      origin === c.env.ADMIN_ORIGIN || (isLocalRequest(c.env, c.req.url) && isLocalOrigin(origin));
    const token = c.req.header('X-CSRF-Token') ?? '';
    if (!ownOrigin || !(await secretsMatch(token, session.csrfToken))) throw forbidden();
  }
  c.set('session', session);
  await next();
});

export const requireBuildToken = createMiddleware<AppEnv>(async (c, next) => {
  const expected = c.env.BUILD_TOKEN ?? '';
  const given = /^Bearer (\S+)$/.exec(c.req.header('Authorization') ?? '')?.[1] ?? '';
  if (expected.length < MIN_BUILD_TOKEN_LENGTH || !(await secretsMatch(given, expected)))
    throw new ApiFailure(401, 'unauthorized', 'A valid build token is required');
  await next();
});
