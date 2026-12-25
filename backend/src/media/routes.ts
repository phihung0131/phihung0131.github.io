import { localizedText, MEDIA_LIMITS } from '@portfolio/contract';
import { Hono } from 'hono';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { connect } from '../db/client';
import type { AppEnv } from '../env';
import { invalidInput } from '../lib/errors';
import { limitBody, parse, readId, readJson } from '../lib/input';
import { changeAlt, deleteMedia, listMedia, serveMedia, storeMedia } from './store';

/** Room for the multipart boundaries and the size fields. */
const FORM_OVERHEAD = 16 * 1024;

const pixels = z.coerce.number().int().min(1).max(50_000).nullable().default(null);
const uploadSchema = z.object({ file: z.instanceof(File), width: pixels, height: pixels });
const altSchema = z.strictObject({ alt: localizedText(300) });

export const mediaRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listMedia(connect(c.env.DB))))
  .post('/', limitBody(MEDIA_LIMITS.maxBytes + FORM_OVERHEAD), async (c) => {
    const form = await c.req.formData().catch(() => {
      throw invalidInput('The upload is not a valid form');
    });
    const { file, ...size } = parse(uploadSchema, Object.fromEntries(form));
    const db = connect(c.env.DB);
    const record = await storeMedia(c.env, db, file, size);
    await recordAudit(db, 'media.upload', record.id);
    return c.json(record);
  })
  .put('/:id', limitBody(16 * 1024), async (c) => {
    const db = connect(c.env.DB);
    const record = await changeAlt(db, readId(c), (await readJson(c, altSchema)).alt);
    await recordAudit(db, 'media.alt', record.id);
    return c.json(record);
  })
  .get('/:id/file', (c) => serveMedia(c.env, connect(c.env.DB), readId(c)))
  .delete('/:id', async (c) => {
    const id = readId(c);
    const db = connect(c.env.DB);
    await deleteMedia(c.env, db, id);
    await recordAudit(db, 'media.delete', id);
    return c.body(null, 204);
  });
