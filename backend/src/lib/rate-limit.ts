import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiFailure } from './errors';

/** One IPv6 customer usually owns a whole /64 network, so its addresses share a key. */
export function clientKey(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [prefix = ''] = ip.split('::');
  return prefix.split(':').slice(0, 4).join(':');
}

export async function enforceRateLimit(c: Context<AppEnv>, limiter: RateLimit): Promise<void> {
  await limitRate(limiter, clientKey(c.req.header('CF-Connecting-IP') ?? 'unknown'));
}

export async function limitRate(limiter: RateLimit, key: string): Promise<void> {
  const { success } = await limiter.limit({ key });
  if (!success) throw new ApiFailure(429, 'rate_limited', 'Too many requests. Try again later');
}
