import type { BatchItem } from 'drizzle-orm/batch';
import { connect, type Db } from '../../src/db/client';
import { auditLog, entries, media, messages, pages } from '../../src/db/schema';
import type { Env } from '../../src/env';
import type { Content } from './rows';

type Store = Pick<Env, 'DB' | 'MEDIA'>;

const insertAll = (db: Db, content: Content): BatchItem<'sqlite'>[] => [
  ...content.files.map(({ row }) => db.insert(media).values(row)),
  ...content.entries.map((row) => db.insert(entries).values(row)),
  ...content.pages.map((row) => db.insert(pages).values(row)),
  ...content.messages.map((row) => db.insert(messages).values(row)),
];

const putFiles = (store: Store, content: Content) =>
  Promise.all(content.files.map(({ row, bytes }) => store.MEDIA.put(row.id, bytes)));

/** For the local database only. The rows change in one transaction, so a failure keeps the old ones. */
export async function replaceContent(store: Store, content: Content): Promise<void> {
  const db = connect(store.DB);
  const { keys: oldFiles } = await store.MEDIA.list();
  await putFiles(store, content);
  await db.batch([
    db.delete(entries),
    // Deleting a parent moves its children to the top level, where equal slugs would collide.
    // The unique indexes ignore trashed pages.
    db.update(pages).set({ trashedAt: Date.now() }),
    db.delete(pages),
    db.delete(media),
    db.delete(messages),
    db.delete(auditLog),
    ...insertAll(db, content),
  ]);
  await Promise.all(oldFiles.map((key) => store.MEDIA.delete(key.name)));
}

/** Refuses a site that has content, and deletes nothing. */
export async function fillEmptySite(store: Store, content: Content): Promise<void> {
  const db = connect(store.DB);
  const existing = await db.batch([
    db.select({ id: entries.id }).from(entries).limit(1),
    db.select({ id: pages.id }).from(pages).limit(1),
  ]);
  if (existing.flat().length > 0)
    throw new Error('The database already has entries or pages. Nothing was changed.');
  const [first, ...rest] = insertAll(db, content);
  if (!first) throw new Error('There is nothing to import.');
  await putFiles(store, content);
  await db.batch([first, ...rest]);
}
