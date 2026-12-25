import {
  type EntryKind,
  entrySchemas,
  reorderSchema,
  saveSchema,
  versionSchema,
} from '@portfolio/contract';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { connect } from '../db/client';
import { deployInBackground, requestDeploy } from '../deploy';
import type { AppEnv } from '../env';
import { notFound } from '../lib/errors';
import { limitBody, readId, readJson } from '../lib/input';
import {
  createEntry,
  deleteEntry,
  listEntries,
  publishEntry,
  reorderEntries,
  saveEntry,
  unpublishEntry,
} from './store';

const createSchema = z.strictObject({ data: z.unknown() });

function readKind(c: Context): EntryKind {
  const kind = c.req.param('kind') ?? '';
  if (!Object.hasOwn(entrySchemas, kind)) throw notFound();
  return kind as EntryKind;
}

export const entryRoutes = new Hono<AppEnv>()
  .use(limitBody(256 * 1024))
  .get('/:kind', async (c) => c.json(await listEntries(connect(c.env.DB), readKind(c))))
  .post('/:kind', async (c) => {
    const kind = readKind(c);
    const db = connect(c.env.DB);
    const record = await createEntry(db, kind, (await readJson(c, createSchema)).data);
    await recordAudit(db, 'entry.create', `${kind}/${record.id}`);
    return c.json(record);
  })
  // Registered before /:kind/:id, which would match it too.
  .put('/:kind/order', async (c) => {
    const kind = readKind(c);
    const db = connect(c.env.DB);
    const records = await reorderEntries(db, kind, (await readJson(c, reorderSchema)).ids);
    await recordAudit(db, 'entry.reorder', kind);
    if (records.some((record) => record.status !== 'draft')) deployInBackground(c);
    return c.json(records);
  })
  .put('/:kind/:id', async (c) => {
    const kind = readKind(c);
    const db = connect(c.env.DB);
    const record = await saveEntry(db, kind, readId(c), await readJson(c, saveSchema));
    await recordAudit(db, 'entry.save', `${kind}/${record.id}`);
    return c.json(record);
  })
  .post('/:kind/:id/publish', async (c) => {
    const kind = readKind(c);
    const db = connect(c.env.DB);
    const { version } = await readJson(c, versionSchema);
    const record = await publishEntry(db, kind, readId(c), version);
    await recordAudit(db, 'entry.publish', `${kind}/${record.id}`);
    return c.json({ record, deploy: await requestDeploy(c.env) });
  })
  .post('/:kind/:id/unpublish', async (c) => {
    const kind = readKind(c);
    const db = connect(c.env.DB);
    const { version } = await readJson(c, versionSchema);
    const record = await unpublishEntry(db, kind, readId(c), version);
    await recordAudit(db, 'entry.unpublish', `${kind}/${record.id}`);
    return c.json({ record, deploy: await requestDeploy(c.env) });
  })
  .delete('/:kind/:id', async (c) => {
    const kind = readKind(c);
    const id = readId(c);
    const db = connect(c.env.DB);
    const wasPublished = await deleteEntry(db, kind, id);
    await recordAudit(db, 'entry.delete', `${kind}/${id}`);
    if (wasPublished) deployInBackground(c);
    return c.body(null, 204);
  });
