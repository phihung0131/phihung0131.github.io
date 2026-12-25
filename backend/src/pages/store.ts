import type { createPageSchema, PageRecord, Visibility } from '@portfolio/contract';
import { pageDataSchema } from '@portfolio/contract';
import { and, eq, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { assertMediaExists, referencedMedia } from '../content/media-refs';
import { assertTranslated, nextStaleLocale, staleUnlessPublished } from '../content/translations';
import { type Db, isUniqueViolation } from '../db/client';
import { pageRevisions, pages } from '../db/schema';
import { invalidInput, notFound, slugTaken, versionConflict } from '../lib/errors';
import { parse } from '../lib/input';
import { getPage, getRevision } from './queries';

const MAX_REVISIONS = 50;
/** Saves that follow each other closely share one revision, so autosave cannot flush the history. */
const REVISION_INTERVAL = 5 * 60 * 1000;

type Changes = Parameters<ReturnType<Db['update']>['set']>[0];

async function getLivePage(db: Db, id: string, version?: number): Promise<PageRecord> {
  const [row] = await db
    .select({ version: pages.version })
    .from(pages)
    .where(and(eq(pages.id, id), isNull(pages.trashedAt)));
  if (!row) throw notFound();
  if (version !== undefined && row.version !== version) throw versionConflict();
  return getPage(db, id);
}

/** The version check is part of the UPDATE, so two writers can never both succeed. */
const updateStatement = (db: Db, id: string, version: number, changes: Changes, guard?: SQL) =>
  db
    .update(pages)
    .set({ ...changes, version: sql`version + 1` })
    .where(and(eq(pages.id, id), eq(pages.version, version), isNull(pages.trashedAt), guard))
    .returning({ id: pages.id });

async function updatePage(
  db: Db,
  id: string,
  version: number,
  changes: Changes,
): Promise<PageRecord> {
  await getLivePage(db, id, version);
  try {
    const updated = await updateStatement(db, id, version, changes);
    if (updated.length === 0) throw versionConflict();
  } catch (error) {
    throw isUniqueViolation(error) ? slugTaken() : error;
  }
  return getPage(db, id);
}

const missingParent = () => invalidInput('The parent page does not exist');

async function assertLiveParent(db: Db, parentId: string | null): Promise<void> {
  if (parentId === null) return;
  const [parent] = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(eq(pages.id, parentId), isNull(pages.trashedAt)));
  if (!parent) throw missingParent();
}

/** Repeats the check inside a write, because the parent can go to the trash just before it. */
const parentIsLive = (parentId: string | null) => sql`(${parentId} is null or exists (
  select 1 from pages parent where parent.id = ${parentId} and parent.trashed_at is null))`;

const nextPosition = (parentId: string | null) =>
  sql`(select coalesce(max(position) + 1, 0) from pages
       where parent_id is ${parentId} and trashed_at is null)`;

export async function createPage(
  db: Db,
  { parentId, slug, data }: z.output<typeof createPageSchema>,
): Promise<PageRecord> {
  await Promise.all([assertLiveParent(db, parentId), assertMediaExists(db, data)]);
  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    const { meta } = await db.run(sql`
      insert into pages (id, parent_id, slug, data, position, created_at, updated_at)
      select ${id}, ${parentId}, ${slug}, ${JSON.stringify(data)}, ${nextPosition(parentId)},
        ${now}, ${now}
      where ${parentIsLive(parentId)}`);
    if (meta.changes === 0) throw missingParent();
  } catch (error) {
    throw isUniqueViolation(error) ? slugTaken() : error;
  }
  return getPage(db, id);
}

/** Replaces the working copy and keeps the previous one as a revision, all in one transaction. */
async function replaceData(
  db: Db,
  id: string,
  version: number,
  changes: { data: string; staleLocale: PageRecord['staleLocale'] },
  minRevisionAge: number,
): Promise<PageRecord> {
  const now = Date.now();
  const [, updated] = await db.batch([
    // The columns are in the order of the table definition.
    db.insert(pageRevisions).select(sql`
      select ${crypto.randomUUID()}, id, data, stale_locale, ${now} from pages
      where id = ${id} and version = ${version} and trashed_at is null
        and not exists (
          select 1 from page_revisions
          where page_id = ${id} and created_at > ${now - minRevisionAge}
        )`),
    updateStatement(db, id, version, {
      data: changes.data,
      staleLocale: staleUnlessPublished(changes.data, changes.staleLocale),
      updatedAt: now,
    }),
    db.delete(pageRevisions).where(
      and(
        eq(pageRevisions.pageId, id),
        sql`id not in (
          select id from page_revisions where page_id = ${id}
          order by created_at desc, rowid desc limit ${MAX_REVISIONS})`,
      ),
    ),
  ]);
  if (updated.length === 0) throw versionConflict();
  return getPage(db, id);
}

export async function savePage(
  db: Db,
  id: string,
  input: { version: number; data?: unknown; translationConfirmed: boolean },
): Promise<PageRecord> {
  const data = parse(pageDataSchema, input.data);
  const current = await getLivePage(db, id, input.version);
  await assertMediaExists(db, data);
  const staleLocale = nextStaleLocale(current, data, input.translationConfirmed);
  const text = JSON.stringify(data);
  if (text === JSON.stringify(current.data))
    return updatePage(db, id, input.version, { staleLocale });
  return replaceData(db, id, input.version, { data: text, staleLocale }, REVISION_INTERVAL);
}

export async function restoreRevision(
  db: Db,
  id: string,
  revisionId: string,
  version: number,
): Promise<PageRecord> {
  await getLivePage(db, id, version);
  const { data, staleLocale } = await getRevision(db, id, revisionId);
  // Always keeps the replaced copy, so restoring can be undone.
  return replaceData(db, id, version, { data: JSON.stringify(data), staleLocale }, 0);
}

export const changeSlug = (db: Db, id: string, slug: string, version: number) =>
  updatePage(db, id, version, { slug, updatedAt: Date.now() });

export const changeVisibility = (db: Db, id: string, visibility: Visibility, version: number) =>
  updatePage(db, id, version, { visibility, updatedAt: Date.now() });

export async function publishPage(db: Db, id: string, version: number): Promise<PageRecord> {
  const { data, staleLocale } = await getLivePage(db, id, version);
  assertTranslated('page', data, staleLocale);
  const now = Date.now();
  return updatePage(db, id, version, {
    publishedData: pages.data,
    publishedMedia: JSON.stringify(referencedMedia(data)),
    publishedAt: sql`coalesce(published_at, ${now})`,
    lastPublishedAt: now,
  });
}

const UNPUBLISHED = {
  publishedData: null,
  publishedMedia: null,
  publishedAt: null,
  lastPublishedAt: null,
};

export const unpublishPage = (db: Db, id: string, version: number) =>
  updatePage(db, id, version, UNPUBLISHED);

/** Returns the page as it was before the move. */
export async function movePage(
  db: Db,
  id: string,
  { parentId, index, version }: { parentId: string | null; index: number; version: number },
): Promise<PageRecord> {
  const before = await getLivePage(db, id, version);
  await assertLiveParent(db, parentId);
  const siblings = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(sql`parent_id is ${parentId}`, isNull(pages.trashedAt), sql`id <> ${id}`))
    .orderBy(pages.position, pages.createdAt);
  const order = siblings.map((row) => row.id).toSpliced(index, 0, id);
  // The check runs inside the UPDATE, so simultaneous changes cannot build a cycle.
  const guard = sql`${parentIsLive(parentId)} and not exists (
    with recursive above(id) as (
      select ${parentId}
      union select p.parent_id from pages p join above on p.id = above.id
    ) select 1 from above where id = ${id})`;
  try {
    const [moved] = await db.batch([
      updateStatement(db, id, version, { parentId, updatedAt: Date.now() }, guard),
      db
        .update(pages)
        .set({
          position: sql`(select key from json_each(${JSON.stringify(order)}) where value = pages.id)`,
        })
        .where(
          and(
            sql`parent_id is ${parentId}`,
            sql`id in (select value from json_each(${JSON.stringify(order)}))`,
            sql`exists (select 1 from pages where id = ${id} and version = ${version + 1})`,
          ),
        ),
    ]);
    if (moved.length === 0) {
      // Tells a change by someone else apart from a place that is not allowed.
      await getLivePage(db, id, version);
      throw invalidInput('A page cannot be moved there');
    }
  } catch (error) {
    throw isUniqueViolation(error) ? slugTaken() : error;
  }
  return before;
}

/** The page and everything below it that is in the same state: live, or trashed together. */
const subtree = (id: string, state: SQL) => sql`id in (
  with recursive below(id) as (
    select ${id}
    union select p.id from pages p join below on p.parent_id = below.id where p.trashed_at ${state}
  ) select id from below)`;

/** Returns the page as it was before. */
export async function trashPage(db: Db, id: string): Promise<PageRecord> {
  const before = await getLivePage(db, id);
  await db
    .update(pages)
    .set({ trashedAt: Date.now(), version: sql`version + 1` })
    .where(and(subtree(id, sql`is null`), isNull(pages.trashedAt)));
  return before;
}

async function freeSlug(db: Db, parentId: string | null, slug: string): Promise<string> {
  const rows = await db
    .select({ slug: pages.slug })
    .from(pages)
    .where(and(sql`parent_id is ${parentId}`, isNull(pages.trashedAt)));
  const taken = new Set(rows.map((row) => row.slug));
  let candidate = slug;
  for (let n = 2; taken.has(candidate); n++)
    candidate = `${slug.slice(0, 90).replace(/-$/, '')}-${n}`;
  return candidate;
}

/**
 * Restores the page with the descendants that were trashed together with it.
 * Everything comes back as a private draft, so nothing returns to the public site by surprise.
 */
export async function restorePage(db: Db, id: string): Promise<PageRecord> {
  const [row] = await db
    .select({ parentId: pages.parentId, slug: pages.slug, trashedAt: pages.trashedAt })
    .from(pages)
    .where(and(eq(pages.id, id), isNotNull(pages.trashedAt)));
  if (!row) throw notFound();
  const [parent] = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(sql`id is ${row.parentId}`, isNull(pages.trashedAt)));
  const parentId = parent?.id ?? null;
  const draft = {
    ...UNPUBLISHED,
    trashedAt: null,
    visibility: 'private',
    version: sql`version + 1`,
  } as const;
  await db.batch([
    db
      .update(pages)
      .set(draft)
      .where(and(subtree(id, sql`= ${row.trashedAt}`), sql`id <> ${id}`)),
    db
      .update(pages)
      .set({
        ...draft,
        parentId,
        slug: await freeSlug(db, parentId, row.slug),
        position: nextPosition(parentId),
      })
      .where(and(eq(pages.id, id), isNotNull(pages.trashedAt))),
  ]);
  return getPage(db, id);
}

/** Children that are still in the trash stay there and lose their parent. */
export async function deletePage(db: Db, id: string): Promise<void> {
  const removed = await db
    .delete(pages)
    .where(and(eq(pages.id, id), isNotNull(pages.trashedAt)))
    .returning({ id: pages.id });
  if (removed.length === 0) throw notFound();
}
