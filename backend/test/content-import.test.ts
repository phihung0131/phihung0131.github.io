import { env } from 'cloudflare:workers';
import type { DocNode, PageSummary } from '@portfolio/contract';
import { expect, it } from 'vitest';
import { buildContent } from '../scripts/content/build';
import { remoteConfig } from '../scripts/content/remote-config';
import { type Content, entryRow } from '../scripts/content/rows';
import { fillEmptySite, replaceContent } from '../scripts/content/write';
import { prepareMedia } from '../src/media/store';
import { Admin, pageData, png, projectData, skillData, snapshot } from './helpers';

async function sampleContent(slug: string): Promise<Content> {
  const file = await prepareMedia(new File([png()], 'cover.png'));
  const data = projectData(slug, { coverId: file.row.id });
  return { files: [file], entries: [entryRow('project', 0, data, true)], pages: [], messages: [] };
}

it('fills an empty site with published content', async () => {
  await fillEmptySite(env, await sampleContent('imported'));
  const result = await snapshot();
  expect(result.collections.project[0]?.data.slug).toBe('imported');
  expect(result.media).toHaveLength(1);
});

it('refuses a site with an entry or a page, and changes nothing', async () => {
  const admin = await Admin.signIn();
  await admin.publicPage('mine');
  await expect(fillEmptySite(env, await sampleContent('imported'))).rejects.toThrow('already has');
  await replaceContent(env, await sampleContent('local'));
  await expect(fillEmptySite(env, await sampleContent('imported'))).rejects.toThrow('already has');
  const result = await snapshot();
  expect(result.collections.project.map((entry) => entry.data.slug)).toEqual(['local']);
  expect((await env.MEDIA.list()).keys).toHaveLength(1);
});

it('keeps the old content when the new content cannot be stored', async () => {
  await replaceContent(env, await sampleContent('old'));
  const broken = await sampleContent('new');
  broken.entries.push(...broken.entries);
  await expect(replaceContent(env, broken)).rejects.toThrow();
  const result = await snapshot();
  expect(result.collections.project[0]?.data.slug).toBe('old');
});

it('applies the publishing rules', () => {
  expect(() => entryRow('skillGroup', 0, skillData('Mạng', ''), true)).toThrow('both languages');
  expect(() => entryRow('skillGroup', 0, { name: 'x' }, true)).toThrow();
});

const readFile = (name: string) => new File([png()], name);

it('publishes a page tree with its images', async () => {
  const image: DocNode = {
    type: 'doc',
    content: [{ type: 'image', attrs: { mediaId: 'photo.png', alt: '', caption: '' } }],
  };
  const child = { slug: 'child', data: pageData('child', { body: { vi: image, en: image } }) };
  const tree = [
    { slug: 'space', data: pageData('space', { coverId: 'photo.png' }), children: [child] },
  ];
  await fillEmptySite(env, await buildContent({}, tree, readFile));

  const { pages, media } = await snapshot();
  expect(pages.map((page) => page.slug).sort()).toEqual(['child', 'space']);
  expect(pages.find((page) => page.slug === 'child')?.parentId).toBe(
    pages.find((page) => page.slug === 'space')?.id,
  );
  expect(media).toHaveLength(1);
  const admin = await Admin.signIn();
  for (const page of await admin.ok<PageSummary[]>('GET', '/pages'))
    expect(page).toMatchObject({ status: 'published', visibility: 'public', reachable: true });
});

it.each([
  ['a missing translation', [{ slug: 'a', data: pageData('a', { title: { vi: 'a', en: '' } }) }]],
  ['a bad slug', [{ slug: 'Not a slug', data: pageData('a') }]],
  ['the same slug twice', Array(2).fill({ slug: 'a', data: pageData('a') })],
  ['an unknown property', [{ slug: 'a', data: pageData('a'), draft: true }]],
])('refuses pages with %s before writing anything', async (_, tree) => {
  await expect(buildContent({}, tree, readFile)).rejects.toThrow();
});

it('refuses the placeholder ids of the repository as a remote target', () => {
  const config = (id: string) => ({
    name: 'portfolio',
    account_id: undefined,
    compatibility_date: '2026-08-15',
    d1_databases: [{ binding: 'DB', database_name: 'portfolio', database_id: id }],
    kv_namespaces: [{ binding: 'MEDIA', id: 'abc123' }],
  });
  expect(() => remoteConfig(config('00000000-0000-0000-0000-000000000000'))).toThrow('id of DB');
  expect(remoteConfig(config('real-id'))).toMatchObject({
    d1_databases: [{ database_id: 'real-id', remote: true }],
    kv_namespaces: [{ id: 'abc123', remote: true }],
  });
});
