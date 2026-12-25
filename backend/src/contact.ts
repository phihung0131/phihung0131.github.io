import { contactMessageSchema } from '@portfolio/contract';
import { count, gt } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { connect } from './db/client';
import { messages } from './db/schema';
import type { AppEnv, Env } from './env';
import { ApiFailure } from './lib/errors';
import { limitBody, readJson } from './lib/input';
import { enforceRateLimit } from './lib/rate-limit';
import { requireSiteOrigin, siteCors } from './lib/site-origin';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_MESSAGES_PER_DAY = 100;
const DAY = 24 * 60 * 60 * 1000;

async function passesTurnstile(env: Env, token: string, ip: string | undefined): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return false;
  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    return z.object({ success: z.literal(true) }).safeParse(await response.json()).success;
  } catch {
    return false;
  }
}

export const contactRoutes = new Hono<AppEnv>()
  .use(siteCors)
  .post('/', requireSiteOrigin, limitBody(32 * 1024), async (c) => {
    await enforceRateLimit(c, c.env.CONTACT_LIMITER);
    const { turnstileToken, ...message } = await readJson(c, contactMessageSchema);
    if (!(await passesTurnstile(c.env, turnstileToken, c.req.header('CF-Connecting-IP'))))
      throw new ApiFailure(403, 'captcha_failed', 'The anti-spam check failed. Try again');
    const db = connect(c.env.DB);
    const now = Date.now();
    const [today] = await db
      .select({ total: count() })
      .from(messages)
      .where(gt(messages.createdAt, now - DAY));
    if ((today?.total ?? 0) >= MAX_MESSAGES_PER_DAY)
      throw new ApiFailure(429, 'rate_limited', 'Too many messages today. Try again tomorrow');
    await db.insert(messages).values({ id: crypto.randomUUID(), ...message, createdAt: now });
    return c.body(null, 204);
  });
