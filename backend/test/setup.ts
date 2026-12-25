import { applyD1Migrations, type D1Migration } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, vi } from 'vitest';
import { outbound } from './helpers';

const { TEST_MIGRATIONS } = env as unknown as { TEST_MIGRATIONS: D1Migration[] };
await applyD1Migrations(env.DB, TEST_MIGRATIONS);

beforeEach(async () => {
  vi.stubGlobal('fetch', outbound.handle);
  outbound.reset();
  const tables = ['entries', 'page_revisions', 'pages', 'media', 'messages', 'sessions'];
  await env.DB.batch(
    [...tables, 'audit_log', 'visit_days', 'visit_pages'].map((table) =>
      env.DB.prepare(`delete from ${table}`),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
