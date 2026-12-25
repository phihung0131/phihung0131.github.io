import { type DocNode, type EntryRecord, entrySchemas, type PageRecord } from '@portfolio/contract';
import { expect, it } from 'vitest';
import { FILE_FIELDS, IMAGE_FIELDS } from '../src/content/media-refs';
import { Admin, BUILD_TOKEN, call, pageData, projectData, snapshot } from './helpers';

const imageDoc = (mediaId: string): DocNode => ({
  type: 'doc',
  content: [{ type: 'image', attrs: { mediaId, alt: '', caption: '' } }],
});
const withImage = (mediaId: string) => ({
  body: { vi: imageDoc(mediaId), en: imageDoc(mediaId) },
});

it('puts only public, published content and its media in the snapshot', async () => {
  const admin = await Admin.signIn();
  const images = [];
  for (let i = 0; i < 6; i++) images.push((await admin.image()).id);
  const [inPublic, inPrivate, inChild, inDraft, inTrash, inProject] = images as [
    string,
    string,
    string,
    string,
    string,
    string,
  ];

  const space = await admin.publicPage('space', null, withImage(inPublic));
  const hidden = await admin.publicPage('hidden-parent', space.id, withImage(inPrivate));
  await admin.publicPage('hidden-child', hidden.id, withImage(inChild));
  await admin.ok('PUT', `/pages/${hidden.id}/visibility`, {
    visibility: 'private',
    version: hidden.version,
  });
  const trashed = await admin.publicPage('trashed', space.id, withImage(inTrash));
  await admin.ok('DELETE', `/pages/${trashed.id}`);
  // The page mentions a private file as plain text, which must not make the file public.
  const mention: DocNode = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: inPrivate }] }],
  };
  await admin.publicPage('mention', space.id, { body: { vi: mention, en: mention } });
  await admin.ok<PageRecord>('PUT', `/pages/${space.id}`, {
    version: space.version,
    data: pageData('unpublished-title', withImage(inDraft)),
  });
  const project = await admin.ok<EntryRecord>('POST', '/entries/project', {
    data: projectData('shown', { galleryIds: [inProject] }),
  });
  await admin.publish(`/entries/project/${project.id}`, 1);
  await admin.ok('POST', '/entries/project', { data: projectData('draft-project') });

  const result = await snapshot();
  expect(result.pages.map((page) => page.slug)).toEqual(['space', 'mention']);
  expect(result.collections.project.map((entry) => entry.data.slug)).toEqual(['shown']);
  expect(result.media.map((item) => item.id).sort()).toEqual([inPublic, inProject].sort());
  expect(result.media.map((item) => item.filename)).not.toContain('file.png');
  const text = JSON.stringify(result);
  for (const secret of ['hidden', 'trashed', 'unpublished-title', 'draft-project', inChild])
    expect(text).not.toContain(secret);

  const statuses = await Promise.all(
    images.map(async (id) => {
      const headers = { Authorization: `Bearer ${BUILD_TOKEN}` };
      return (await call(`/api/build/media/${id}`, { headers })).status;
    }),
  );
  expect(statuses).toEqual([200, 404, 404, 404, 404, 200]);
});

it('gives a valid empty snapshot for a new site', async () => {
  expect(await snapshot()).toMatchObject({
    profile: null,
    settings: null,
    collections: { project: [], contact: [] },
    pages: [],
    media: [],
  });
});

it('knows every field of the contract that holds media', () => {
  const fields = Object.values(entrySchemas)
    .flatMap((schema) => Object.keys(schema.shape))
    .filter((field) => /Ids?$/.test(field) && field !== 'credentialId');
  expect([...IMAGE_FIELDS, ...FILE_FIELDS]).toEqual(expect.arrayContaining(fields));
});

it('leaves sessions, messages and secrets out of the backup', async () => {
  const admin = await Admin.signIn();
  await admin.publicPage('space');
  const backup = await admin.ok<Record<string, unknown[]>>('GET', '/backup');
  expect(Object.keys(backup)).toEqual(['createdAt', 'entries', 'pages', 'media']);
  expect(backup.pages?.[0]).toMatchObject({ slug: 'space', data: { title: { en: 'space' } } });
});
