import { type TranslateReply, translateSchema } from '@portfolio/contract';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { limitBody, readJson } from '../lib/input';
import { limitRate } from '../lib/rate-limit';
import { translate } from './translate';

export const translateRoutes = new Hono<AppEnv>().post('/', limitBody(64 * 1024), async (c) => {
  const request = await readJson(c, translateSchema);
  await limitRate(c.env.TRANSLATE_LIMITER, c.var.session.email);
  const reply: TranslateReply = { segments: await translate(c.env, request) };
  return c.json(reply);
});
