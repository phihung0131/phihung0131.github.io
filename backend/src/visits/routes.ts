import { visitSchema } from '@portfolio/contract';
import { Hono } from 'hono';
import { findSession } from '../auth/sessions';
import type { AppEnv } from '../env';
import { limitBody, readJson } from '../lib/input';
import { enforceRateLimit } from '../lib/rate-limit';
import { requireSiteOrigin, siteCors } from '../lib/site-origin';
import { countVisit } from './store';

const BOT =
  /(?<!cu)bot|crawl|spider|slurp|scrape|preview|headless|lighthouse|facebookexternalhit|curl|wget|python|http-?client|node-fetch|axios/i;

const isBot = (userAgent: string | undefined) => !userAgent || BOT.test(userAgent);

export const visitRoutes = new Hono<AppEnv>()
  .use(siteCors)
  .post('/', requireSiteOrigin, limitBody(1024), async (c) => {
    await enforceRateLimit(c, c.env.VISIT_LIMITER);
    const visit = await readJson(c, visitSchema);
    if (!isBot(c.req.header('User-Agent')) && !(await findSession(c)))
      await countVisit(c.env.DB, visit, Date.now());
    return c.body(null, 204);
  });
