import { cors } from 'hono/cors';
import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiFailure } from './errors';

export const siteCors = cors({
  origin: (origin, c) => (origin === c.env.SITE_ORIGIN ? origin : null),
  allowMethods: ['POST'],
  allowHeaders: ['Content-Type'],
  maxAge: 600,
});

export const requireSiteOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.header('Origin') !== c.env.SITE_ORIGIN)
    throw new ApiFailure(403, 'forbidden', 'The request was refused');
  await next();
});
