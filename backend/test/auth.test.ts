import { env } from 'cloudflare:workers';
import type { SessionRecord } from '@portfolio/contract';
import { describe, expect, it, vi } from 'vitest';
import {
  ADMIN,
  Admin,
  call,
  cookieFrom,
  expectError,
  googleSignIn,
  newIp,
  outbound,
} from './helpers';

const LOCAL = 'http://localhost:8787';
const localEnv = { ADMIN_ORIGIN: 'http://localhost:5173', DEV_LOGIN: 'true' };
const countSessions = () => env.DB.prepare('select count(*) from sessions').first('count(*)');

describe('Google sign-in', () => {
  it('starts with PKCE, state and nonce, and a redirect URI from configuration', async () => {
    const response = await call('/api/auth/google/start', { origin: 'https://spoofed.test' });
    const url = new URL(response.headers.get('Location') ?? '');
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ADMIN}/api/auth/google/callback`);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toHaveLength(43);
    expect(response.headers.get('Set-Cookie')).toMatch(
      /^__Host-sign-in=.*HttpOnly; Secure; SameSite=Lax/,
    );
  });

  it('creates a session and stores only a hash of its token', async () => {
    const response = await googleSignIn();
    expect(response.headers.get('Location')).toBe('/');
    expect(outbound.tokenRequest?.get('code_verifier')).toHaveLength(43);
    const cookie = response.headers.getSetCookie().find((c) => c.startsWith('__Host-session='));
    expect(cookie).toMatch(/Path=\/; HttpOnly; Secure; SameSite=Strict/);
    const token = cookie?.split(/[=;]/)[1] ?? '';
    const row = await env.DB.prepare('select * from sessions').first();
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it.each([
    ['another issuer', { iss: 'https://evil.test' }],
    ['another audience', { aud: 'other-client' }],
    ['an expired token', { exp: 1 }],
    ['another nonce', { nonce: 'other' }],
    ['an unverified email', { email_verified: false }],
    ['an email_verified that is not a boolean', { email_verified: 'true' }],
    ['an email that is not allowed', { email: 'stranger@example.com' }],
    ['an email that contains an allowed one', { email: 'xowner@example.com' }],
  ])('refuses %s', async (_, claims) => {
    const response = await googleSignIn(claims);
    expect(response.headers.get('Location')).toBe('/login?error=denied');
    expect(await countSessions()).toBe(0);
  });

  it('refuses a callback with a wrong state or without the cookie', async () => {
    const start = await call('/api/auth/google/start');
    const state = new URL(start.headers.get('Location') ?? '').searchParams.get('state');
    const attempts = [
      call('/api/auth/google/callback?code=x&state=wrong', {
        headers: { Cookie: cookieFrom(start) },
      }),
      call(`/api/auth/google/callback?code=x&state=${state}`),
    ];
    for (const response of await Promise.all(attempts))
      expect(response.headers.get('Location')).toBe('/login?error=denied');
    expect(outbound.tokenRequest).toBeNull();
  });

  it('records denied accounts', async () => {
    await googleSignIn({ email: 'stranger@example.com' });
    const admin = await Admin.signIn();
    expect(await admin.audit()).toContainEqual(
      expect.objectContaining({ action: 'auth.denied', target: 'stranger@example.com' }),
    );
  });

  it('records a stranger once a day, and few of them', async () => {
    const admin = await Admin.signIn();
    const denied = async () =>
      (await admin.audit()).filter((row) => row.action === 'auth.denied').length;
    for (let i = 0; i < 3; i++) await googleSignIn({ email: 'Stranger@example.com' });
    expect(await denied()).toBe(1);
    for (let i = 0; i < 25; i++) await googleSignIn({ email: `stranger${i}@example.com` });
    expect(await denied()).toBe(20);
    expect((await googleSignIn()).headers.get('Location')).toBe('/');
  });

  it.each(['ADMIN_EMAILS', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'])(
    'is closed without %s',
    async (name) => {
      const response = await call('/api/auth/google/start', { env: { [name]: '' } });
      expect(response.headers.get('Location')).toBe('/login?error=not_configured');
    },
  );

  it('limits attempts from one address', async () => {
    const headers = { 'CF-Connecting-IP': newIp() };
    const responses: Response[] = [];
    for (let i = 0; i < 21; i++) responses.push(await call('/api/auth/google/start', { headers }));
    await expectError(responses.at(-1) as Response, 429, 'rate_limited');
  });
});

describe('sessions', () => {
  it('end on logout', async () => {
    const admin = await Admin.signIn();
    const headers = { Cookie: admin.cookie, Origin: ADMIN, 'X-CSRF-Token': admin.csrf };
    expect((await call('/api/auth/logout', { method: 'POST', headers })).status).toBe(204);
    await expectError(await call('/api/auth/me', { headers }), 401, 'unauthorized');
  });

  it('end when they are revoked, idle or too old', async () => {
    const admin = await Admin.signIn();
    const other = await Admin.signIn();
    const sessions = await admin.ok<SessionRecord[]>('GET', '/sessions');
    const target = sessions.find((session) => !session.current);
    await admin.ok('DELETE', `/sessions/${target?.id}`);
    expect((await other.request('GET', '/sessions')).status).toBe(401);

    vi.useFakeTimers({ now: Date.now() + 25 * 3600_000, toFake: ['Date'] });
    expect((await admin.request('GET', '/sessions')).status).toBe(401);
  });

  it('expire after seven days even when they are used every day', async () => {
    const admin = await Admin.signIn();
    const start = Date.now();
    const statuses: number[] = [];
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let hours = 20; hours <= 180; hours += 20) {
      vi.setSystemTime(start + hours * 3600_000);
      statuses.push((await admin.request('GET', '/sessions')).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 401]);
  });

  it('end when the address leaves the allowlist', async () => {
    const admin = await Admin.signIn();
    const env = { ADMIN_EMAILS: 'second@example.com' };
    expect((await admin.request('GET', '/pages', undefined, env)).status).toBe(401);
  });
});

describe('local sign-in', () => {
  it('works on localhost with a cookie that http accepts', async () => {
    const response = await call('/api/auth/dev', { origin: LOCAL, env: localEnv });
    expect(response.headers.get('Location')).toBe('/');
    expect(response.headers.get('Set-Cookie')).toMatch(/^session=.*HttpOnly; SameSite=Strict$/);
    const me = await call('/api/auth/me', {
      origin: LOCAL,
      env: localEnv,
      headers: { Cookie: cookieFrom(response) },
    });
    expect(me.status).toBe(200);
  });

  it.each([
    ['a spoofed host in production', LOCAL, { DEV_LOGIN: 'true' }],
    ['a public host', ADMIN, localEnv],
    ['the flag missing', LOCAL, { ...localEnv, DEV_LOGIN: undefined }],
    ['another flag value', LOCAL, { ...localEnv, DEV_LOGIN: '1' }],
  ])('does not exist with %s', async (_, origin, env) => {
    await expectError(await call('/api/auth/dev', { origin, env }), 404, 'not_found');
    expect(await countSessions()).toBe(0);
  });

  it('does not accept the local cookie name in production', async () => {
    const admin = await Admin.signIn();
    const Cookie = admin.cookie.replaceAll('__Host-session', 'session');
    expect((await call('/api/auth/me', { headers: { Cookie } })).status).toBe(401);
  });
});
