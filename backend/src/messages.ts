import type { MessageRecord } from '@portfolio/contract';
import { desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { recordAudit } from './audit';
import { connect, isoTime } from './db/client';
import { messages } from './db/schema';
import type { AppEnv } from './env';
import { notFound } from './lib/errors';
import { limitBody, readId, readJson } from './lib/input';

const LIST_LIMIT = 500;
const readSchema = z.strictObject({ read: z.boolean() });

const toRecord = (row: typeof messages.$inferSelect): MessageRecord => ({
  ...row,
  createdAt: isoTime(row.createdAt),
});

export const messageRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const rows = await connect(c.env.DB)
      .select()
      .from(messages)
      .orderBy(desc(messages.createdAt))
      .limit(LIST_LIMIT);
    return c.json(rows.map(toRecord));
  })
  .put('/:id', limitBody(1024), async (c) => {
    const { read } = await readJson(c, readSchema);
    const db = connect(c.env.DB);
    const [row] = await db
      .update(messages)
      .set({ read })
      .where(eq(messages.id, readId(c)))
      .returning();
    if (!row) throw notFound();
    await recordAudit(db, read ? 'message.read' : 'message.unread', row.id);
    return c.json(toRecord(row));
  })
  .delete('/:id', async (c) => {
    const id = readId(c);
    const db = connect(c.env.DB);
    const removed = await db
      .delete(messages)
      .where(eq(messages.id, id))
      .returning({ id: messages.id });
    if (removed.length === 0) throw notFound();
    await recordAudit(db, 'message.delete', id);
    return c.body(null, 204);
  });
