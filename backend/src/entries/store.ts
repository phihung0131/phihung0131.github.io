import {
  type EntryData,
  type EntryKind,
  type EntryRecord,
  entrySchemas,
} from '@portfolio/contract';
import { and, asc, eq, sql } from 'drizzle-orm';
import { assertMediaExists, referencedMedia } from '../content/media-refs';
import { publishStatus } from '../content/status';
import { assertTranslated, nextStaleLocale, staleUnlessPublished } from '../content/translations';
import { type Db, inJsonList, isoTime, isUniqueViolation } from '../db/client';
import { entries } from '../db/schema';
import { ApiFailure, notFound, slugTaken, versionConflict } from '../lib/errors';
import { parse } from '../lib/input';

type EntryRow = typeof entries.$inferSelect;
type EntryChanges = Parameters<ReturnType<Db['update']>['set']>[0];

const columns = {
  id: entries.id,
  kind: entries.kind,
  position: entries.position,
  data: entries.data,
  staleLocale: entries.staleLocale,
  version: entries.version,
  createdAt: entries.createdAt,
  updatedAt: entries.updatedAt,
  publishedAt: entries.publishedAt,
  status: publishStatus,
};

type SelectedEntry = Pick<EntryRow, Exclude<keyof typeof columns, 'status'>> & {
  status: EntryRecord['status'];
};

const toRecord = (row: SelectedEntry): EntryRecord => ({
  ...row,
  data: JSON.parse(row.data),
  createdAt: isoTime(row.createdAt),
  updatedAt: isoTime(row.updatedAt),
  publishedAt: row.publishedAt === null ? null : isoTime(row.publishedAt),
});

const slugOf = (data: EntryData) => ('slug' in data ? data.slug : null);

export async function listEntries(db: Db, kind: EntryKind): Promise<EntryRecord[]> {
  const rows = await db
    .select(columns)
    .from(entries)
    .where(eq(entries.kind, kind))
    .orderBy(asc(entries.position), asc(entries.createdAt));
  return rows.map(toRecord);
}

async function getEntry(db: Db, kind: EntryKind, id: string): Promise<EntryRecord> {
  const [row] = await db
    .select(columns)
    .from(entries)
    .where(and(eq(entries.id, id), eq(entries.kind, kind)));
  if (!row) throw notFound();
  return toRecord(row);
}

export async function createEntry(db: Db, kind: EntryKind, input: unknown): Promise<EntryRecord> {
  const data = parse(entrySchemas[kind], input);
  await assertMediaExists(db, data);
  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    await db.insert(entries).values({
      id,
      kind,
      data: JSON.stringify(data),
      slug: slugOf(data),
      position: sql`(select coalesce(max(position) + 1, 0) from entries where kind = ${kind})`,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    if (kind === 'project') throw slugTaken();
    throw new ApiFailure(409, 'version_conflict', 'This record already exists. Reload it');
  }
  return getEntry(db, kind, id);
}

/** The version check is part of the UPDATE, so two writers can never both succeed. */
async function updateEntry(
  db: Db,
  current: EntryRecord,
  version: number,
  changes: EntryChanges,
): Promise<EntryRecord> {
  try {
    const updated = await db
      .update(entries)
      .set({ ...changes, version: sql`version + 1` })
      .where(and(eq(entries.id, current.id), eq(entries.version, version)))
      .returning(columns);
    if (!updated[0]) throw versionConflict();
    return toRecord(updated[0]);
  } catch (error) {
    throw isUniqueViolation(error) ? slugTaken() : error;
  }
}

export async function saveEntry(
  db: Db,
  kind: EntryKind,
  id: string,
  input: { version: number; data?: unknown; translationConfirmed: boolean },
): Promise<EntryRecord> {
  const data = parse(entrySchemas[kind], input.data);
  const current = await getEntry(db, kind, id);
  if (current.version !== input.version) throw versionConflict();
  await assertMediaExists(db, data);
  const text = JSON.stringify(data);
  const staleLocale = nextStaleLocale(current, data, input.translationConfirmed);
  return updateEntry(db, current, input.version, {
    data: text,
    slug: slugOf(data),
    staleLocale: staleUnlessPublished(text, staleLocale),
    updatedAt: Date.now(),
  });
}

export async function publishEntry(
  db: Db,
  kind: EntryKind,
  id: string,
  version: number,
): Promise<EntryRecord> {
  const current = await getEntry(db, kind, id);
  if (current.version !== version) throw versionConflict();
  assertTranslated(kind, current.data, current.staleLocale);
  const now = Date.now();
  return updateEntry(db, current, version, {
    publishedData: entries.data,
    publishedSlug: entries.slug,
    publishedMedia: JSON.stringify(referencedMedia(current.data)),
    publishedAt: sql`coalesce(published_at, ${now})`,
    lastPublishedAt: now,
  });
}

export async function unpublishEntry(
  db: Db,
  kind: EntryKind,
  id: string,
  version: number,
): Promise<EntryRecord> {
  return updateEntry(db, await getEntry(db, kind, id), version, {
    publishedData: null,
    publishedSlug: null,
    publishedMedia: null,
    publishedAt: null,
    lastPublishedAt: null,
  });
}

export async function reorderEntries(
  db: Db,
  kind: EntryKind,
  ids: string[],
): Promise<EntryRecord[]> {
  const current = await db.select({ id: entries.id }).from(entries).where(eq(entries.kind, kind));
  const wanted = new Set(ids);
  if (ids.length !== current.length || current.some((row) => !wanted.has(row.id)))
    throw versionConflict();
  await db
    .update(entries)
    .set({
      position: sql`(select key from json_each(${JSON.stringify(ids)}) where value = entries.id)`,
    })
    .where(and(eq(entries.kind, kind), inJsonList(entries.id, ids)));
  return listEntries(db, kind);
}

/** Reports whether the entry was on the public site. */
export async function deleteEntry(db: Db, kind: EntryKind, id: string): Promise<boolean> {
  const [removed] = await db
    .delete(entries)
    .where(and(eq(entries.id, id), eq(entries.kind, kind)))
    .returning({ publishedAt: entries.publishedAt });
  if (!removed) throw notFound();
  return removed.publishedAt !== null;
}
