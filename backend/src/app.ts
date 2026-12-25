import { Hono } from 'hono';
import { adminRoutes } from './admin';
import { authRoutes } from './auth/routes';
import { buildRoutes } from './build';
import { contactRoutes } from './contact';
import type { AppEnv } from './env';
import { handleError, notFound } from './lib/errors';
import { adminPageHeaders, apiHeaders } from './lib/headers';

const api = new Hono<AppEnv>()
  .use(apiHeaders)
  .use(async (c, next) => {
    await next();
    if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
  })
  .route('/public/contact', contactRoutes)
  .route('/build', buildRoutes)
  .route('/auth', authRoutes)
  .route('/admin', adminRoutes)
  .all('*', () => {
    throw notFound();
  });

export const app = new Hono<AppEnv>()
  .onError(handleError)
  .route('/api', api)
  .get('*', adminPageHeaders, async (c) => {
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    // The headers of the original are read-only, and the middleware adds to them.
    return new Response(asset.body, asset);
  })
  .notFound((c) => handleError(notFound(), c));
