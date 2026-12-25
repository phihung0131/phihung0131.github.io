import type { SessionRecord } from '@portfolio/contract';
import { and, desc, eq, gt, lt, or } from 'drizzle-orm';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { connect, type Db, isoTime } from '../db/client';
import { sessions } from '../db/schema';
import { type AppEnv, isLocalRequest, type Session } from '../env';
import { randomToken, sha256 } from '../lib/crypto';
import { isAllowedEmail } from './allowlist';

const HOUR = 60 * 60 * 1000;
const ABSOLUTE_LIFETIME = 7 * 24 * HOUR;
const IDLE_LIFETIME = 24 * HOUR;
/** Activity is saved at most this often, to spare D1 writes. */
const TOUCH_INTERVAL = HOUR;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Browsers do not all accept Secure cookies on http://localhost, so local work uses a plain one. */
function sessionCookie(c: Context<AppEnv>) {
  const secure = !isLocalRequest(c.env, c.req.url);
  return {
    name: secure ? '__Host-session' : 'session',
    // Strict still works after the Google redirect: the page is public, and its own
    // requests to the API are same-site.
    options: { httpOnly: true, secure, sameSite: 'Strict', path: '/' } as const,
  };
}

export async function startSession(c: Context<AppEnv>, email: string): Promise<void> {
  const token = randomToken();
  const now = Date.now();
  await connect(c.env.DB)
    .insert(sessions)
    .values({
      id: crypto.randomUUID(),
      tokenHash: await sha256(token),
      email,
      userAgent: (c.req.header('User-Agent') ?? '').slice(0, 300),
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + ABSOLUTE_LIFETIME,
    });
  const { name, options } = sessionCookie(c);
  setCookie(c, name, token, { ...options, maxAge: ABSOLUTE_LIFETIME / 1000 });
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  const { name, options } = sessionCookie(c);
  deleteCookie(c, name, options);
}

export async function findSession(c: Context<AppEnv>): Promise<Session | null> {
  const token = getCookie(c, sessionCookie(c).name);
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  const db = connect(c.env.DB);
  const now = Date.now();
  const [row] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenHash, await sha256(token)),
        gt(sessions.expiresAt, now),
        gt(sessions.lastSeenAt, now - IDLE_LIFETIME),
      ),
    );
  // Removing an address from ADMIN_EMAILS ends its sessions too.
  if (!row || !isAllowedEmail(c.env, row.email)) return null;
  if (row.lastSeenAt < now - TOUCH_INTERVAL)
    await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, row.id));
  return { id: row.id, email: row.email, csrfToken: await sha256(`csrf:${token}`) };
}

export async function listSessions(db: Db, currentId: string): Promise<SessionRecord[]> {
  const now = Date.now();
  const rows = await db
    .select()
    .from(sessions)
    .where(and(gt(sessions.expiresAt, now), gt(sessions.lastSeenAt, now - IDLE_LIFETIME)))
    .orderBy(desc(sessions.createdAt));
  return rows.map((row) => ({
    id: row.id,
    userAgent: row.userAgent,
    createdAt: isoTime(row.createdAt),
    expiresAt: isoTime(Math.min(row.expiresAt, row.lastSeenAt + IDLE_LIFETIME)),
    current: row.id === currentId,
  }));
}

export async function revokeSession(db: Db, id: string): Promise<boolean> {
  const removed = await db
    .delete(sessions)
    .where(eq(sessions.id, id))
    .returning({ id: sessions.id });
  return removed.length > 0;
}

export const deleteExpiredSessions = (db: Db, now: number) =>
  db
    .delete(sessions)
    .where(or(lt(sessions.expiresAt, now), lt(sessions.lastSeenAt, now - IDLE_LIFETIME)));
