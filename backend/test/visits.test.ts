import { env } from 'cloudflare:workers';
import type { VisitStats } from '@portfolio/contract';
import { describe, expect, it, vi } from 'vitest';
import { cleanUp } from '../src/cleanup';
import { countVisit, MAX_PAGES_PER_DAY, MAX_VIEWS_PER_DAY } from '../src/visits/store';
import { ADMIN, Admin, call, expectError, newIp, SITE } from './helpers';

const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36';
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const visit = { path: '/projects/kestrel', locale: 'en', first: true } as const;

const send = (body: object = visit, headers: Record<string, string> = {}) =>
  call('/api/public/visits', {
    method: 'POST',
    headers: {
      Origin: SITE,
      'Content-Type': 'application/json',
      'User-Agent': BROWSER,
      ...headers,
    },
    body: JSON.stringify(body),
  });
const stats = async () => (await Admin.signIn()).ok<VisitStats>('GET', '/visits');
const count = (path: string, time = Date.now()) => countVisit(env.DB, { ...visit, path }, time);
const views = () =>
  env.DB.prepare('select coalesce(sum(views), 0) as n from visit_days').first('n');

describe('a page view', () => {
  it('is counted, and only the first one of a tab is a visit', async () => {
    const response = await send();
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    await send({ ...visit, first: false });
    await send({ path: '/', locale: 'vi', first: false });
    await send({ path: '/', locale: 'en', first: false });
    await send({ path: '/', locale: 'en', first: false });
    const { today, last7Days, last30Days, total, topPages } = await stats();
    for (const period of [today, last7Days, last30Days, total])
      expect(period).toEqual({ visits: 1, views: 5 });
    expect(topPages).toEqual([
      { path: '/', views: 3 },
      { path: '/projects/kestrel', views: 2 },
    ]);
  });

  it('is refused from another origin, when it is not valid and when it is too large', async () => {
    await expectError(await send(visit, { Origin: 'https://evil.test' }), 403, 'forbidden');
    await expectError(await send(visit, { Origin: ADMIN }), 403, 'forbidden');
    await expectError(await send({ ...visit, path: 'https://evil.test' }), 400, 'invalid_input');
    await expectError(await send({ ...visit, user: 'a' }), 400, 'invalid_input');
    await expectError(await send({ ...visit, path: 'a'.repeat(2000) }), 413, 'too_large');
    expect(await views()).toBe(0);
  });

  it.each([
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/143.0.0.0',
    'curl/8.5.0',
    '',
  ])('of a bot is ignored without a sign: "%s"', async (userAgent) => {
    expect((await send(visit, { 'User-Agent': userAgent })).status).toBe(204);
    expect(await views()).toBe(0);
  });

  it('of the signed-in owner is ignored, but a made-up cookie changes nothing', async () => {
    const { cookie } = await Admin.signIn();
    expect((await send(visit, { Cookie: cookie })).status).toBe(204);
    expect(await views()).toBe(0);
    await send(visit, { Cookie: `__Host-session=${'a'.repeat(43)}` });
    expect(await views()).toBe(1);
  });

  it('is limited per address', async () => {
    const headers = { 'CF-Connecting-IP': newIp() };
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await send(visit, headers)).status);
    expect(statuses.filter((status) => status === 204)).toHaveLength(60);
    expect(statuses.at(-1)).toBe(429);
  });

  it('counts for the day in Vietnam', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T16:59:59Z');
    await send();
    vi.setSystemTime('2026-03-01T17:00:00Z');
    await send();
    await send();
    const { days, today } = await stats();
    expect(days.slice(-2)).toEqual([
      { date: '2026-03-01', visits: 1, views: 1 },
      { date: '2026-03-02', visits: 2, views: 2 },
    ]);
    expect(today.views).toBe(2);
  });
});

describe('the counters', () => {
  it('lose nothing when views arrive together', async () => {
    await Promise.all(Array.from({ length: 40 }, (_, i) => count(i % 2 ? '/' : '/blog')));
    const { today, topPages } = await stats();
    expect(today).toEqual({ visits: 40, views: 40 });
    expect(topPages.map((page) => page.views)).toEqual([20, 20]);
  });

  it('put the pages above the daily limit in one row, and still count known pages', async () => {
    await count('/');
    for (let i = 0; i < MAX_PAGES_PER_DAY + 20; i++) await count(`/made-up-${i}`);
    await count('/');
    const pages = await env.DB.prepare('select path, views from visit_pages').all();
    expect(pages.results).toHaveLength(MAX_PAGES_PER_DAY + 1);
    expect(pages.results).toContainEqual({ path: '', views: 21 });
    const { today, topPages } = await stats();
    expect(today.views).toBe(MAX_PAGES_PER_DAY + 22);
    expect(topPages[0]).toEqual({ path: '/', views: 2 });
    expect(topPages.some((page) => page.path === '')).toBe(false);
  });

  it('stop at the daily ceiling, and start again the next day', async () => {
    await count('/');
    await env.DB.prepare('update visit_days set views = ?')
      .bind(MAX_VIEWS_PER_DAY - 1)
      .run();
    await count('/');
    await count('/');
    await count('/new');
    expect(await views()).toBe(MAX_VIEWS_PER_DAY);
    expect(await env.DB.prepare('select sum(views) as n from visit_pages').first('n')).toBe(2);
    await count('/', Date.now() + DAY);
    expect(await views()).toBe(MAX_VIEWS_PER_DAY + 1);
  });
});

describe('the statistics', () => {
  it('need a session', async () => {
    await expectError(await call('/api/admin/visits'), 401, 'unauthorized');
  });

  it('list 30 days with zeros for the empty ones', async () => {
    const now = Date.now();
    for (const daysAgo of [0, 6, 7, 29, 30]) await count('/', now - daysAgo * DAY);
    const { days, today, last7Days, last30Days, total, topPages } = await stats();
    expect(days).toHaveLength(30);
    expect(days.map((day) => day.date)).toEqual(days.map((day) => day.date).toSorted());
    expect(days.filter((day) => day.views === 0)).toHaveLength(26);
    expect([today, last7Days, last30Days, total].map((period) => period.views)).toEqual([
      1, 2, 4, 5,
    ]);
    expect(topPages).toEqual([{ path: '/', views: 4 }]);
  });

  it('are zero on a new site', async () => {
    const { total, topPages } = await stats();
    expect({ total, topPages }).toEqual({ total: { visits: 0, views: 0 }, topPages: [] });
  });

  it('keep the total when the page detail is cleaned up after 400 days', async () => {
    const now = Date.now();
    await count('/old', now - 401 * DAY);
    await count('/kept', now - 400 * DAY);
    await cleanUp(env.DB, now);
    const { results } = await env.DB.prepare('select path from visit_pages').all();
    expect(results).toEqual([{ path: '/kept' }]);
    expect((await stats()).total).toEqual({ visits: 2, views: 2 });
  });

  it('are in the backup as daily totals', async () => {
    await count('/', Date.parse('2026-03-01T05:00:00Z'));
    const backup = await (await Admin.signIn()).ok<{ visits: object[] }>('GET', '/backup');
    expect(backup.visits).toEqual([{ date: '2026-03-01', visits: 1, views: 1 }]);
  });
});

it('tells the admin app where the site is and when the session ends', async () => {
  const { cookie } = await Admin.signIn();
  const me = await call('/api/auth/me', { headers: { Cookie: cookie } });
  const body = await me.json<{ siteUrl: string; expiresAt: string }>();
  expect(body.siteUrl).toBe(`${SITE}/`);
  expect(Date.parse(body.expiresAt) - Date.now()).toBeGreaterThan(7 * DAY - HOUR);
});
