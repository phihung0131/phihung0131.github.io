import { describe, expect, it } from 'vitest';
import { adminRoutes } from '../src/admin';
import { ADMIN, Admin, BUILD_TOKEN, call, expectError, SITE } from './helpers';

const ID = '3f0c1f43-6f0e-4a0b-9d57-0d5c7f1f2a11';

const routes = adminRoutes.routes
  .filter((route) => route.method !== 'ALL')
  .map(({ method, path }) => ({
    method,
    path: path.replace(':kind', 'project').replace(/:\w+/g, ID),
  }));
const writes = routes.filter((route) => route.method !== 'GET');

describe('admin routes', () => {
  it('are all listed', () => {
    expect(new Set(routes.map((r) => r.method + r.path)).size).toBeGreaterThanOrEqual(33);
  });

  it.each(routes)('$method $path needs a session', async ({ method, path }) => {
    const headers = { Origin: ADMIN, Cookie: `__Host-session=${'a'.repeat(43)}` };
    await expectError(await call(`/api/admin${path}`, { method, headers }), 401, 'unauthorized');
  });

  it('refuse every write without the CSRF token or from another origin', async () => {
    const admin = await Admin.signIn();
    const other = await Admin.signIn();
    const Cookie = admin.cookie;
    const attempts: Record<string, string>[] = [
      { Cookie, Origin: ADMIN },
      { Cookie, Origin: ADMIN, 'X-CSRF-Token': other.csrf },
      { Cookie, Origin: SITE, 'X-CSRF-Token': admin.csrf },
      { Cookie, 'X-CSRF-Token': admin.csrf },
      { Cookie, Origin: 'http://localhost:5173', 'X-CSRF-Token': admin.csrf },
    ];
    for (const { method, path } of writes)
      for (const headers of attempts)
        await expectError(await call(`/api/admin${path}`, { method, headers }), 403, 'forbidden');
  });

  it('send no CORS headers', async () => {
    const response = await call('/api/admin/pages', {
      method: 'OPTIONS',
      headers: { Origin: SITE, 'Access-Control-Request-Method': 'GET' },
    });
    expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false);
  });
});

describe('build routes', () => {
  it.each([
    ['no token', {}, {}],
    ['a wrong token', { Authorization: 'Bearer wrong' }, {}],
    ['an empty configured token', { Authorization: 'Bearer ' }, { BUILD_TOKEN: '' }],
    ['a short configured token', { Authorization: 'Bearer short' }, { BUILD_TOKEN: 'short' }],
    [
      'a missing configured token',
      { Authorization: 'Bearer undefined' },
      { BUILD_TOKEN: undefined },
    ],
  ])('refuse %s', async (_, headers, env) => {
    for (const path of ['/snapshot', `/media/${ID}`])
      await expectError(
        await call(`/api/build${path}`, { headers: headers as HeadersInit, env }),
        401,
        'unauthorized',
      );
  });

  it('do not accept a session, and the token does not open admin routes', async () => {
    const admin = await Admin.signIn();
    const asAdmin = await call('/api/build/snapshot', { headers: { Cookie: admin.cookie } });
    expect(asAdmin.status).toBe(401);
    const asBuild = await call('/api/admin/pages', {
      headers: { Authorization: `Bearer ${BUILD_TOKEN}` },
    });
    expect(asBuild.status).toBe(401);
  });
});

describe('responses', () => {
  it('have security headers and are not cached', async () => {
    const { headers } = await call('/api/auth/me');
    expect(headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Cache-Control')).toBe('no-store');
  });

  it('protect the admin pages', async () => {
    const response = await call('/pages/some-page');
    expect(response.headers.get('Content-Security-Policy')).toContain("script-src 'self'");
    expect(response.headers.get('Content-Security-Policy')).toContain(
      `connect-src 'self' ${SITE};`,
    );
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    await response.body?.cancel();
  });

  it('hide the reason of an unexpected failure', async () => {
    const admin = await Admin.signIn();
    const failing = {
      prepare: () => {
        throw new Error('secret detail');
      },
    } as unknown as D1Database;
    const response = await admin.request('GET', '/pages', undefined, { DB: failing });
    const text = await response.clone().text();
    await expectError(response, 500, 'internal');
    expect(text).not.toContain('secret detail');
  });

  it('use ApiError for bad input', async () => {
    const admin = await Admin.signIn();
    await expectError(await admin.request('GET', '/nothing'), 404, 'not_found');
    await expectError(await admin.request('GET', '/entries/constructor'), 404, 'not_found');
    await expectError(await admin.request('GET', '/pages/not-a-uuid'), 404, 'not_found');
    await expectError(await admin.request('POST', '/pages'), 400, 'invalid_input');
    await expectError(await admin.request('POST', '/pages', {}), 400, 'invalid_input');
    const large = { text: 'x'.repeat(1024 * 1024) };
    await expectError(await admin.request('POST', '/pages', large), 413, 'too_large');
  });
});
