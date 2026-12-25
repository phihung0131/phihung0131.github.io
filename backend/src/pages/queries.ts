import type { PageData, PageRecord, PageRevision, PageSummary } from '@portfolio/contract';
import { and, asc, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { publishStatus } from '../content/status';
import { type Db, isoTime } from '../db/client';
import { pageRevisions, pages } from '../db/schema';
import { notFound } from '../lib/errors';
import { reachablePages } from './tree';

/** Leaves the page bodies in the database. */
const summaryColumns = {
  id: pages.id,
  parentId: pages.parentId,
  position: pages.position,
  slug: pages.slug,
  title: sql<string>`json_extract(data, '$.title')`,
  icon: sql<string>`json_extract(data, '$.icon')`,
  visibility: pages.visibility,
  status: publishStatus,
  staleLocale: pages.staleLocale,
  version: pages.version,
  createdAt: pages.createdAt,
  updatedAt: pages.updatedAt,
  publishedAt: pages.publishedAt,
};

export const treeColumns = {
  id: pages.id,
  parentId: pages.parentId,
  visibility: pages.visibility,
  published: sql<boolean>`published_data is not null`.mapWith(Boolean),
};

const selectSummaries = (db: Db) => db.select(summaryColumns).from(pages);
type SummaryRow = Awaited<ReturnType<typeof selectSummaries>>[number];

const toSummary = (row: SummaryRow, reachable: boolean): PageSummary => ({
  ...row,
  title: JSON.parse(row.title),
  reachable,
  createdAt: isoTime(row.createdAt),
  updatedAt: isoTime(row.updatedAt),
  publishedAt: row.publishedAt === null ? null : isoTime(row.publishedAt),
});

export async function listPages(db: Db): Promise<PageSummary[]> {
  const rows = await selectSummaries(db)
    .where(isNull(pages.trashedAt))
    .orderBy(asc(pages.position), asc(pages.createdAt));
  const reachable = reachablePages(
    rows.map((row) => ({ ...row, published: row.status !== 'draft' })),
  );
  return rows.map((row) => toSummary(row, reachable.has(row.id)));
}

export async function listTrash(db: Db): Promise<PageSummary[]> {
  const rows = await selectSummaries(db)
    .where(isNotNull(pages.trashedAt))
    .orderBy(desc(pages.trashedAt), asc(pages.position));
  return rows.map((row) => toSummary(row, false));
}

/** Pages in the trash can be read, so that the author can check them before restoring. */
export async function getPage(db: Db, id: string): Promise<PageRecord> {
  const [[row], tree] = await db.batch([
    db
      .select({ ...summaryColumns, data: pages.data })
      .from(pages)
      .where(eq(pages.id, id)),
    db.select(treeColumns).from(pages).where(isNull(pages.trashedAt)),
  ]);
  if (!row) throw notFound();
  return { ...toSummary(row, reachablePages(tree).has(id)), data: JSON.parse(row.data) };
}

export async function listRevisions(db: Db, pageId: string): Promise<PageRevision[]> {
  const rows = await db
    .select({
      id: pageRevisions.id,
      createdAt: pageRevisions.createdAt,
      title: sql<string>`json_extract(data, '$.title')`,
    })
    .from(pageRevisions)
    .where(eq(pageRevisions.pageId, pageId))
    .orderBy(desc(pageRevisions.createdAt), sql`rowid desc`);
  return rows.map((row) => ({
    ...row,
    createdAt: isoTime(row.createdAt),
    title: JSON.parse(row.title),
  }));
}

export async function getRevision(db: Db, pageId: string, revisionId: string) {
  const [row] = await db
    .select({ data: pageRevisions.data, staleLocale: pageRevisions.staleLocale })
    .from(pageRevisions)
    .where(and(eq(pageRevisions.id, revisionId), eq(pageRevisions.pageId, pageId)));
  if (!row) throw notFound();
  return { data: JSON.parse(row.data) as PageData, staleLocale: row.staleLocale };
}
