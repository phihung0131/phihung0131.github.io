import { env } from 'cloudflare:workers';
import type { PageRecord, PageRevision, PageSummary } from '@portfolio/contract';
import { describe, expect, it, vi } from 'vitest';
import { cleanUp } from '../src/cleanup';
import { Admin, expectError, outbound, pageData, snapshot } from './helpers';

const slugs = async () => (await snapshot()).pages.map((page) => page.slug).sort();
const create = (admin: Admin, slug: string, parentId: string | null = null) =>
  admin.ok<PageRecord>('POST', '/pages', { parentId, slug, data: pageData(slug) });

describe('visibility', () => {
  it('needs every ancestor to be public and published', async () => {
    const admin = await Admin.signIn();
    const space = await admin.publicPage('space');
    const section = await admin.publicPage('section', space.id);
    const article = await admin.publicPage('article', section.id);
    expect(article.reachable).toBe(true);
    expect(await slugs()).toEqual(['article', 'section', 'space']);

    outbound.deploys = 0;
    await admin.ok('PUT', `/pages/${section.id}/visibility`, {
      visibility: 'private',
      version: section.version,
    });
    expect(outbound.deploys).toBe(1);
    expect(await slugs()).toEqual(['space']);
    const pages = await admin.ok<PageSummary[]>('GET', '/pages');
    expect(pages.filter((page) => page.reachable).map((page) => page.slug)).toEqual(['space']);
  });

  it('starts private and as a draft', async () => {
    const admin = await Admin.signIn();
    const page = await create(admin, 'new');
    expect(page).toMatchObject({ visibility: 'private', status: 'draft', reachable: false });
    await admin.publish(`/pages/${page.id}`, 1);
    expect(await slugs()).toEqual([]);
  });
});

describe('tree', () => {
  it('refuses cycles', async () => {
    const admin = await Admin.signIn();
    const a = await create(admin, 'a');
    const b = await create(admin, 'b', a.id);
    const c = await create(admin, 'c', b.id);
    for (const parentId of [a.id, b.id, c.id])
      await expectError(
        await admin.request('POST', `/pages/${a.id}/move`, { parentId, index: 0, version: 1 }),
        400,
        'invalid_input',
      );
  });

  it('puts no page below a parent that is trashed at the same moment', async () => {
    const admin = await Admin.signIn();
    /** The parent goes to the trash after every check, just before the write itself. */
    const racing = (parentId: string) => {
      const trash = () => admin.ok('DELETE', `/pages/${parentId}`);
      return new Proxy(env.DB, {
        get(db, key) {
          if (key === 'batch')
            return async (statements: D1PreparedStatement[]) => {
              if (statements.length === 2 && ++batches === 2) await trash();
              return db.batch(statements);
            };
          return (query: string) => {
            const statement = db.prepare(query);
            if (!query.includes('insert into pages')) return statement;
            const run = async (values: unknown[]) => {
              await trash();
              return statement.bind(...values).run();
            };
            return { bind: (...values: unknown[]) => ({ run: () => run(values) }) };
          };
        },
      });
    };
    let batches = 0;
    const moved = await create(admin, 'moved');
    const first = await create(admin, 'first');
    const move = await admin.request(
      'POST',
      `/pages/${moved.id}/move`,
      { parentId: first.id, index: 0, version: 1 },
      { DB: racing(first.id) },
    );
    await expectError(move, 400, 'invalid_input');
    const second = await create(admin, 'second');
    const created = await admin.request(
      'POST',
      '/pages',
      { parentId: second.id, slug: 'child', data: pageData('child') },
      { DB: racing(second.id) },
    );
    await expectError(created, 400, 'invalid_input');
    const live = await admin.ok<PageSummary[]>('GET', '/pages');
    expect(live.map((page) => [page.slug, page.parentId])).toEqual([['moved', null]]);
  });

  it('reports a change during a move as a version conflict', async () => {
    const admin = await Admin.signIn();
    const page = await create(admin, 'page');
    let batches = 0;
    const DB = new Proxy(env.DB, {
      get(db, key) {
        if (key !== 'batch') return db.prepare.bind(db);
        return async (statements: D1PreparedStatement[]) => {
          if (++batches === 2)
            await admin.ok('PUT', `/pages/${page.id}`, { version: 1, data: pageData('new') });
          return db.batch(statements);
        };
      },
    });
    const body = { parentId: null, index: 0, version: 1 };
    const response = await admin.request('POST', `/pages/${page.id}/move`, body, { DB });
    await expectError(response, 409, 'version_conflict');
  });

  it('places a page at the wanted index', async () => {
    const admin = await Admin.signIn();
    const parent = await create(admin, 'parent');
    await create(admin, 'a', parent.id);
    await create(admin, 'b', parent.id);
    const moved = await create(admin, 'moved');
    const pages = await admin.ok<PageSummary[]>('POST', `/pages/${moved.id}/move`, {
      parentId: parent.id,
      index: 1,
      version: 1,
    });
    const children = pages.filter((page) => page.parentId === parent.id);
    expect(children.map((page) => page.slug)).toEqual(['a', 'moved', 'b']);
    await expectError(
      await admin.request('POST', `/pages/${moved.id}/move`, {
        parentId: null,
        index: 0,
        version: 1,
      }),
      409,
      'version_conflict',
    );
  });

  it('keeps slugs unique among siblings only', async () => {
    const admin = await Admin.signIn();
    const space = await create(admin, 'same');
    const child = await create(admin, 'same', space.id);
    const again = { parentId: null, slug: 'same', data: pageData('x') };
    await expectError(await admin.request('POST', '/pages', again), 409, 'slug_taken');
    await expectError(
      await admin.request('POST', '/pages', { ...again, parentId: space.id }),
      409,
      'slug_taken',
    );
    const move = { parentId: null, index: 0, version: 1 };
    await expectError(
      await admin.request('POST', `/pages/${child.id}/move`, move),
      409,
      'slug_taken',
    );
    const other = await create(admin, 'other');
    await expectError(
      await admin.request('PUT', `/pages/${other.id}/slug`, { slug: 'same', version: 1 }),
      409,
      'slug_taken',
    );
  });
});

describe('trash', () => {
  it('takes the descendants along, and restores them as private drafts', async () => {
    const admin = await Admin.signIn();
    const space = await admin.publicPage('space');
    const child = await admin.publicPage('child', space.id);
    outbound.deploys = 0;
    await admin.ok('DELETE', `/pages/${space.id}`);
    expect(outbound.deploys).toBe(1);
    expect(await slugs()).toEqual([]);
    expect(await admin.ok('GET', '/pages')).toEqual([]);
    expect(await admin.ok('GET', '/pages/trash')).toHaveLength(2);
    const save = { version: child.version + 1, data: pageData('x') };
    await expectError(await admin.request('PUT', `/pages/${child.id}`, save), 404, 'not_found');

    await create(admin, 'space');
    const restored = await admin.ok<PageRecord>('POST', `/pages/${space.id}/restore`);
    expect(restored).toMatchObject({ slug: 'space-2', visibility: 'private', status: 'draft' });
    const pages = await admin.ok<PageSummary[]>('GET', '/pages');
    expect(pages.find((page) => page.id === child.id)).toMatchObject({
      parentId: space.id,
      visibility: 'private',
      status: 'draft',
    });
  });

  it('deletes for good from the trash only', async () => {
    const admin = await Admin.signIn();
    const page = await create(admin, 'page');
    const path = `/pages/${page.id}/permanent`;
    await expectError(await admin.request('DELETE', path), 404, 'not_found');
    await admin.ok('DELETE', `/pages/${page.id}`);
    await admin.ok('DELETE', path);
    await expectError(await admin.request('GET', `/pages/${page.id}`), 404, 'not_found');
  });

  it('is emptied after 30 days, together with expired sessions and old audit rows', async () => {
    const admin = await Admin.signIn();
    const page = await create(admin, 'old');
    await create(admin, 'live');
    await admin.ok('DELETE', `/pages/${page.id}`);
    const count = (table: string) =>
      env.DB.prepare(`select count(*) as n from ${table}`).first('n');
    const day = 24 * 3600_000;
    await cleanUp(env.DB, Date.now() + 29 * day);
    expect([await count('pages'), await count('sessions')]).toEqual([2, 0]);
    expect(await count('audit_log')).toBeGreaterThan(0);
    await cleanUp(env.DB, Date.now() + 181 * day);
    expect([await count('pages'), await count('audit_log')]).toEqual([1, 0]);
  });
});

describe('revisions', () => {
  it('keep earlier copies, at most 50, and can be restored', async () => {
    const admin = await Admin.signIn();
    const page = await create(admin, 'v1');
    const path = `/pages/${page.id}`;
    const save = (version: number) =>
      admin.ok('PUT', path, { version, data: pageData(`v${version + 1}`) });
    await save(1);
    // Close to the previous save, so it adds no revision.
    await save(2);
    let revisions = await admin.ok<PageRevision[]>('GET', `${path}/revisions`);
    expect(revisions.map((revision) => revision.title.en)).toEqual(['v1']);

    const restored = await admin.ok<PageRecord>('POST', `${path}/restore-revision`, {
      revisionId: revisions[0]?.id,
      version: 3,
    });
    expect(restored.title.en).toBe('v1');
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let version = 4; version < 56; version++) {
      vi.setSystemTime(start + version * 6 * 60_000);
      await save(version);
    }
    revisions = await admin.ok('GET', `${path}/revisions`);
    expect(revisions).toHaveLength(50);
    expect(revisions[0]?.title.en).toBe('v55');
  });

  it('cannot be read through another page', async () => {
    const admin = await Admin.signIn();
    const a = await create(admin, 'a');
    const b = await create(admin, 'b');
    await admin.ok('PUT', `/pages/${a.id}`, { version: 1, data: pageData('a2') });
    const [revision] = await admin.ok<PageRevision[]>('GET', `/pages/${a.id}/revisions`);
    const response = await admin.request('GET', `/pages/${b.id}/revisions/${revision?.id}`);
    await expectError(response, 404, 'not_found');
  });
});

it('refuses old versions on every page write', async () => {
  const admin = await Admin.signIn();
  const page = await create(admin, 'page');
  const path = `/pages/${page.id}`;
  await admin.ok('PUT', path, { version: 1, data: pageData('new') });
  const attempts: [string, string, object][] = [
    ['PUT', '', { data: pageData('x') }],
    ['PUT', '/slug', { slug: 'x' }],
    ['PUT', '/visibility', { visibility: 'public' }],
    ['POST', '/publish', {}],
    ['POST', '/unpublish', {}],
    ['POST', '/move', { parentId: null, index: 0 }],
    ['POST', '/restore-revision', { revisionId: crypto.randomUUID() }],
  ];
  for (const [method, suffix, body] of attempts)
    await expectError(
      await admin.request(method, path + suffix, { ...body, version: 1 }),
      409,
      'version_conflict',
    );
  expect(await admin.ok('GET', path)).toMatchObject({ version: 2, slug: 'page', status: 'draft' });
});
