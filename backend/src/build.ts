import { COLLECTION_KINDS, type MediaRecord, type PublicPage } from '@portfolio/contract';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { requireBuildToken } from './auth/guards';
import { connect, type Db, inJsonList, isoTime } from './db/client';
import { entries, media, pages } from './db/schema';
import type { AppEnv } from './env';
import { notFound } from './lib/errors';
import { readId } from './lib/input';
import { serveMedia, toMediaRecord } from './media/store';
import { reachablePages } from './pages/tree';

const publicPageFilter = and(
  eq(pages.visibility, 'public'),
  isNotNull(pages.publishedData),
  isNull(pages.trashedAt),
);

function keepReachable<T extends { id: string; parentId: string | null }>(rows: T[]): T[] {
  const reachable = reachablePages(
    rows.map((row) => ({ ...row, visibility: 'public', published: true })),
  );
  return rows.filter((row) => reachable.has(row.id));
}

const mediaIdsOf = (rows: { publishedMedia: string | null }[]) => [
  ...new Set(rows.flatMap((row) => JSON.parse(row.publishedMedia ?? '[]') as string[])),
];

/**
 * Joins the stored JSON text without parsing it, because parsing and printing a whole site
 * again could pass the 10 ms of CPU time that a request may use.
 */
export async function buildSnapshot(db: Db): Promise<string> {
  const [entryRows, pageRows] = await db.batch([
    db
      .select({
        id: entries.id,
        kind: entries.kind,
        publishedData: entries.publishedData,
        publishedMedia: entries.publishedMedia,
      })
      .from(entries)
      .where(isNotNull(entries.publishedData))
      .orderBy(asc(entries.position), asc(entries.createdAt)),
    db
      .select({
        id: pages.id,
        parentId: pages.parentId,
        position: pages.position,
        slug: pages.slug,
        publishedData: pages.publishedData,
        publishedMedia: pages.publishedMedia,
        publishedAt: pages.publishedAt,
        lastPublishedAt: pages.lastPublishedAt,
      })
      .from(pages)
      .where(publicPageFilter)
      .orderBy(asc(pages.position), asc(pages.createdAt)),
  ]);
  const publicPages = keepReachable(pageRows);
  const mediaRows = await db
    .select()
    .from(media)
    .where(inJsonList(media.id, mediaIdsOf([...entryRows, ...publicPages])));

  const byKind = Map.groupBy(entryRows, (row) => row.kind);
  const singleton = (kind: 'profile' | 'settings') =>
    byKind.get(kind)?.[0]?.publishedData ?? 'null';
  const collections = COLLECTION_KINDS.map((kind) => {
    const items = (byKind.get(kind) ?? []).map(
      (row) => `{"id":"${row.id}","data":${row.publishedData}}`,
    );
    return `"${kind}":[${items.join()}]`;
  });
  const pageItems = publicPages.map((row) => {
    const head: Omit<PublicPage, 'data'> = {
      id: row.id,
      parentId: row.parentId,
      position: row.position,
      slug: row.slug,
      publishedAt: isoTime(row.publishedAt ?? 0),
      // The time of the last publication. The time of the last draft is nobody's business.
      updatedAt: isoTime(row.lastPublishedAt ?? 0),
    };
    return `${JSON.stringify(head).slice(0, -1)},"data":${row.publishedData}}`;
  });
  // The name that the owner gave the file can say more than the file itself.
  const mediaItems: MediaRecord[] = mediaRows.map((row) =>
    toMediaRecord({ ...row, filename: `${row.id}.${row.mime.split('/')[1]}` }),
  );
  return `{"generatedAt":"${isoTime(Date.now())}","profile":${singleton('profile')},"settings":${singleton('settings')},"collections":{${collections.join()}},"pages":[${pageItems.join()}],"media":${JSON.stringify(mediaItems)}}`;
}

async function isPublicMedia(db: Db, id: string): Promise<boolean> {
  const [entryRows, pageRows] = await db.batch([
    db
      .select({ publishedMedia: entries.publishedMedia })
      .from(entries)
      .where(isNotNull(entries.publishedData)),
    db
      .select({ id: pages.id, parentId: pages.parentId, publishedMedia: pages.publishedMedia })
      .from(pages)
      .where(publicPageFilter),
  ]);
  return mediaIdsOf([...entryRows, ...keepReachable(pageRows)]).includes(id);
}

export const buildRoutes = new Hono<AppEnv>()
  .use(requireBuildToken)
  .get('/snapshot', async (c) =>
    c.body(await buildSnapshot(connect(c.env.DB)), 200, { 'Content-Type': 'application/json' }),
  )
  .get('/media/:id', async (c) => {
    const id = readId(c);
    const db = connect(c.env.DB);
    if (!(await isPublicMedia(db, id))) throw notFound();
    return serveMedia(c.env, db, id);
  });
