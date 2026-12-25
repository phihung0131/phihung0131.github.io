import {
  createPageSchema,
  movePageSchema,
  type PageRecord,
  saveSchema,
  slugSchema,
  versionSchema,
  visibilitySchema,
} from '@portfolio/contract';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { connect } from '../db/client';
import { deployInBackground, requestDeploy } from '../deploy';
import type { AppEnv } from '../env';
import { limitBody, readId, readJson } from '../lib/input';
import { getPage, getRevision, listPages, listRevisions, listTrash } from './queries';
import {
  changeSlug,
  changeVisibility,
  createPage,
  deletePage,
  movePage,
  publishPage,
  restorePage,
  restoreRevision,
  savePage,
  trashPage,
  unpublishPage,
} from './store';

const slugChangeSchema = z.strictObject({ slug: slugSchema, version: z.number().int() });
const visibilityChangeSchema = z.strictObject({
  visibility: visibilitySchema,
  version: z.number().int(),
});
const restoreRevisionSchema = z.strictObject({ revisionId: z.uuid(), version: z.number().int() });

/** A page that was never public itself has nothing public below it either. */
const mayBePublic = (page: PageRecord) => page.visibility === 'public' && page.status !== 'draft';

const audit = (c: Context<AppEnv>, action: string, id: string) =>
  recordAudit(connect(c.env.DB), `page.${action}`, id);

export const pageRoutes = new Hono<AppEnv>()
  // A working and a published copy must fit in one D1 row of 2 MB.
  .use(limitBody(900 * 1024))
  .get('/', async (c) => c.json(await listPages(connect(c.env.DB))))
  .get('/trash', async (c) => c.json(await listTrash(connect(c.env.DB))))
  .post('/', async (c) => {
    const page = await createPage(connect(c.env.DB), await readJson(c, createPageSchema));
    await audit(c, 'create', page.id);
    return c.json(page);
  })
  .get('/:id', async (c) => c.json(await getPage(connect(c.env.DB), readId(c))))
  .put('/:id', async (c) => {
    const page = await savePage(connect(c.env.DB), readId(c), await readJson(c, saveSchema));
    await audit(c, 'save', page.id);
    return c.json(page);
  })
  .put('/:id/slug', async (c) => {
    const { slug, version } = await readJson(c, slugChangeSchema);
    const page = await changeSlug(connect(c.env.DB), readId(c), slug, version);
    await audit(c, 'slug', page.id);
    if (mayBePublic(page)) deployInBackground(c);
    return c.json(page);
  })
  .put('/:id/visibility', async (c) => {
    const { visibility, version } = await readJson(c, visibilityChangeSchema);
    const record = await changeVisibility(connect(c.env.DB), readId(c), visibility, version);
    await audit(c, `visibility.${visibility}`, record.id);
    return c.json({ record, deploy: await requestDeploy(c.env) });
  })
  .post('/:id/publish', async (c) => {
    const { version } = await readJson(c, versionSchema);
    const record = await publishPage(connect(c.env.DB), readId(c), version);
    await audit(c, 'publish', record.id);
    return c.json({ record, deploy: await requestDeploy(c.env) });
  })
  .post('/:id/unpublish', async (c) => {
    const { version } = await readJson(c, versionSchema);
    const record = await unpublishPage(connect(c.env.DB), readId(c), version);
    await audit(c, 'unpublish', record.id);
    return c.json({ record, deploy: await requestDeploy(c.env) });
  })
  .post('/:id/move', async (c) => {
    const db = connect(c.env.DB);
    const page = await movePage(db, readId(c), await readJson(c, movePageSchema));
    await audit(c, 'move', page.id);
    if (mayBePublic(page)) deployInBackground(c);
    return c.json(await listPages(db));
  })
  .get('/:id/revisions', async (c) => c.json(await listRevisions(connect(c.env.DB), readId(c))))
  .get('/:id/revisions/:revisionId', async (c) => {
    const revision = await getRevision(connect(c.env.DB), readId(c), readId(c, 'revisionId'));
    return c.json(revision.data);
  })
  .post('/:id/restore-revision', async (c) => {
    const { revisionId, version } = await readJson(c, restoreRevisionSchema);
    const page = await restoreRevision(connect(c.env.DB), readId(c), revisionId, version);
    await audit(c, 'restore_revision', page.id);
    return c.json(page);
  })
  .delete('/:id', async (c) => {
    const page = await trashPage(connect(c.env.DB), readId(c));
    await audit(c, 'trash', page.id);
    if (mayBePublic(page)) deployInBackground(c);
    return c.body(null, 204);
  })
  .post('/:id/restore', async (c) => {
    const page = await restorePage(connect(c.env.DB), readId(c));
    await audit(c, 'restore', page.id);
    return c.json(page);
  })
  .delete('/:id/permanent', async (c) => {
    const id = readId(c);
    await deletePage(connect(c.env.DB), id);
    await audit(c, 'delete', id);
    return c.body(null, 204);
  });
