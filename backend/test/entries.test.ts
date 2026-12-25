import { env } from 'cloudflare:workers';
import type { EntryRecord, PageRecord } from '@portfolio/contract';
import { describe, expect, it, vi } from 'vitest';
import {
  Admin,
  expectError,
  outbound,
  pageData,
  projectData,
  skillData,
  snapshot,
} from './helpers';

type Skill = EntryRecord<'skillGroup'>;
const create = (admin: Admin, vi: string, en: string) =>
  admin.ok<Skill>('POST', '/entries/skillGroup', { data: skillData(vi, en) });

describe('publishing rules', () => {
  it('reports a first draft in one language as missing, not stale', async () => {
    const admin = await Admin.signIn();
    const entry = await create(admin, 'Mạng', '');
    expect(entry.staleLocale).toBeNull();
    const response = await admin.request('POST', `/entries/skillGroup/${entry.id}/publish`, {
      version: 1,
    });
    const { error } = await expectError(response, 422, 'translation_missing');
    expect(error.missing).toEqual([{ field: 'name', locale: 'en' }]);

    const filled = await admin.ok<Skill>('PUT', `/entries/skillGroup/${entry.id}`, {
      version: 1,
      data: skillData('Mạng', 'Networks'),
    });
    expect(filled.staleLocale).toBeNull();
  });

  it('blocks a language that fell behind until it is updated or confirmed', async () => {
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'Mạng', 'Networks');
    const path = `/entries/skillGroup/${id}`;
    const save = (version: number, vi: string, en: string, translationConfirmed = false) =>
      admin.ok<Skill>('PUT', path, { version, data: skillData(vi, en), translationConfirmed });

    expect((await save(1, 'Mạng máy tính', 'Networks')).staleLocale).toBe('en');
    await expectError(
      await admin.request('POST', `${path}/publish`, { version: 2 }),
      422,
      'translation_stale',
    );
    // Editing the same language again changes nothing.
    expect((await save(2, 'Mạng LAN', 'Networks')).staleLocale).toBe('en');
    expect((await save(3, 'Mạng LAN', 'LAN')).staleLocale).toBeNull();
    expect((await save(4, 'Mạng LAN', 'Local networks')).staleLocale).toBe('vi');
    expect((await save(5, 'Mạng LAN', 'Local networks', true)).staleLocale).toBeNull();
    expect((await admin.publish(path, 6)).status).toBe('published');
  });

  it('clears the outdated mark when the text is the published one again', async () => {
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'Mạng', 'Networks');
    const path = `/entries/skillGroup/${id}`;
    await admin.publish(path, 1);
    const save = (version: number, vi: string) =>
      admin.ok<Skill>('PUT', path, { version, data: skillData(vi, 'Networks') });
    expect(await save(2, 'Mạng LAN')).toMatchObject({ status: 'modified', staleLocale: 'en' });
    expect(await save(3, 'Mạng')).toMatchObject({ status: 'published', staleLocale: null });

    const page = await admin.publicPage('page');
    const savePage = (version: number, vi: string) =>
      admin.ok<PageRecord>('PUT', `/pages/${page.id}`, {
        version,
        data: pageData('page', { title: { vi, en: 'page' } }),
      });
    expect((await savePage(page.version, 'trang')).staleLocale).toBe('en');
    expect((await savePage(page.version + 1, 'page')).staleLocale).toBeNull();
  });

  it('keeps the published copy until the next publish', async () => {
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'Cũ', 'Old');
    const path = `/entries/skillGroup/${id}`;
    await admin.publish(path, 1);
    const saved = await admin.ok<Skill>('PUT', path, { version: 2, data: skillData('Mới', 'New') });
    expect(saved.status).toBe('modified');
    expect((await snapshot()).collections.skillGroup[0]?.data.name.en).toBe('Old');
    await admin.publish(path, 3);
    expect((await snapshot()).collections.skillGroup[0]?.data.name.en).toBe('New');
    await admin.ok('POST', `${path}/unpublish`, { version: 4 });
    expect((await snapshot()).collections.skillGroup).toEqual([]);
  });
});

describe('writes', () => {
  it('refuse an old version and change nothing', async () => {
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'A', 'A');
    const path = `/entries/skillGroup/${id}`;
    await admin.ok('PUT', path, { version: 1, data: skillData('B', 'B') });
    const attempts = [
      admin.request('PUT', path, { version: 1, data: skillData('C', 'C') }),
      admin.request('POST', `${path}/publish`, { version: 1 }),
      admin.request('POST', `${path}/unpublish`, { version: 1 }),
    ];
    for (const response of await Promise.all(attempts))
      await expectError(response, 409, 'version_conflict');
    const [entry] = await admin.ok<Skill[]>('GET', '/entries/skillGroup');
    expect(entry).toMatchObject({ version: 2, status: 'draft', data: { name: { en: 'B' } } });
  });

  it('let only one of two simultaneous saves win', async () => {
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'A', 'A');
    const responses = await Promise.all(
      ['B', 'C', 'D'].map((name) =>
        admin.request('PUT', `/entries/skillGroup/${id}`, {
          version: 1,
          data: skillData(name, name),
        }),
      ),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  });

  it('allow one singleton', async () => {
    const admin = await Admin.signIn();
    const empty = { vi: '', en: '' };
    const data = {
      ...{ fullName: empty, headline: empty, location: empty, summary: empty, goals: empty },
      ...{ openToWork: false, openToWorkNote: empty, portraitId: null },
    };
    await admin.ok('POST', '/entries/profile', { data });
    const second = await admin.request('POST', '/entries/profile', { data });
    expect(second.status).toBe(409);
  });

  it('keep project slugs unique in drafts and on the public site', async () => {
    const admin = await Admin.signIn();
    const add = (slug: string) =>
      admin.request('POST', '/entries/project', { data: projectData(slug) });
    const first = await (await add('one')).json<EntryRecord>();
    await expectError(await add('one'), 409, 'slug_taken');

    // The draft gives up its slug, but the published copy still uses it.
    await admin.publish(`/entries/project/${first.id}`, 1);
    await admin.ok('PUT', `/entries/project/${first.id}`, { version: 2, data: projectData('two') });
    const second = await (await add('one')).json<EntryRecord>();
    await expectError(
      await admin.request('POST', `/entries/project/${second.id}/publish`, { version: 1 }),
      409,
      'slug_taken',
    );
  });

  it('refuse media that does not exist', async () => {
    const admin = await Admin.signIn();
    const data = projectData('one', { coverId: crypto.randomUUID() });
    await expectError(
      await admin.request('POST', '/entries/project', { data }),
      400,
      'invalid_input',
    );
  });

  it('reorder all entries of a kind or none', async () => {
    const admin = await Admin.signIn();
    const ids = [];
    for (const name of ['A', 'B', 'C']) ids.push((await create(admin, name, name)).id);
    const order = ids.toReversed();
    const sorted = await admin.ok<Skill[]>('PUT', '/entries/skillGroup/order', { ids: order });
    expect(sorted.map((entry) => entry.id)).toEqual(order);
    const partial = await admin.request('PUT', '/entries/skillGroup/order', {
      ids: ids.slice(1),
    });
    await expectError(partial, 409, 'version_conflict');
  });
});

describe('deploys', () => {
  it('start for published content only', async () => {
    const admin = await Admin.signIn();
    const draft = await create(admin, 'A', 'A');
    const published = await create(admin, 'B', 'B');
    await admin.ok('DELETE', `/entries/skillGroup/${draft.id}`);
    expect(outbound.deploys).toBe(0);
    await admin.publish(`/entries/skillGroup/${published.id}`, 1);
    await admin.ok('PUT', '/entries/skillGroup/order', { ids: [published.id] });
    await admin.ok('DELETE', `/entries/skillGroup/${published.id}`);
    expect(outbound.deploys).toBe(3);
  });

  it('start even when the audit log cannot be written', async () => {
    const admin = await Admin.signIn();
    const page = await admin.publicPage('page');
    outbound.deploys = 0;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await env.DB.exec(
      "create trigger full before insert on audit_log begin select raise(abort, 'full'); end",
    );
    const body = { visibility: 'private', version: page.version };
    const response = await admin.request('PUT', `/pages/${page.id}/visibility`, body);
    await env.DB.exec('drop trigger full');
    expect(response.status).toBe(200);
    expect(outbound.deploys).toBe(1);
    expect(log).toHaveBeenCalled();
  });

  it('that fail leave the content published and are recorded', async () => {
    outbound.githubStatus = 500;
    const admin = await Admin.signIn();
    const { id } = await create(admin, 'A', 'A');
    const result = await admin.ok('POST', `/entries/skillGroup/${id}/publish`, { version: 1 });
    expect(result).toMatchObject({ record: { status: 'published' }, deploy: { status: 'failed' } });
    expect((await admin.request('DELETE', `/entries/skillGroup/${id}`)).status).toBe(204);
    const failures = (await admin.audit()).filter((row) => row.action === 'deploy.failed');
    expect(failures).toHaveLength(2);

    outbound.githubStatus = 200;
    await admin.ok('POST', '/deploy');
    const queued = (await admin.audit()).filter((row) => row.action === 'deploy.queued');
    expect(queued.map((row) => row.target)).toEqual(['deploy-site.yml']);
  });

  it('are reported as not configured without a token', async () => {
    const admin = await Admin.signIn();
    const response = await admin.request('POST', '/deploy', undefined, { GITHUB_TOKEN: '' });
    expect(await response.json()).toMatchObject({ status: 'not_configured' });
  });
});
