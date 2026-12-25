import { type EntryKind, entrySchemas, type PageData, pageDataSchema } from '@portfolio/contract';
import { referencedMedia } from '../../src/content/media-refs';
import { assertTranslated } from '../../src/content/translations';
import type { entries, messages, pages } from '../../src/db/schema';
import type { prepareMedia } from '../../src/media/store';

export type Content = {
  files: Awaited<ReturnType<typeof prepareMedia>>[];
  entries: (typeof entries.$inferInsert)[];
  /** Parents come before their children. */
  pages: (typeof pages.$inferInsert)[];
  messages: (typeof messages.$inferInsert)[];
};

function publishedColumns(kind: string, data: object, publishedAt: number) {
  assertTranslated(kind, data, null);
  return {
    publishedData: JSON.stringify(data),
    publishedMedia: JSON.stringify(referencedMedia(data)),
    publishedAt,
    lastPublishedAt: publishedAt,
  };
}

/** Follows the same rules as saving, and publishing, through the API. */
export function entryRow(
  kind: EntryKind,
  position: number,
  input: unknown,
  published: boolean,
): Content['entries'][number] {
  const data = entrySchemas[kind].parse(input);
  const slug = 'slug' in data ? data.slug : null;
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    kind,
    position,
    slug,
    data: JSON.stringify(data),
    createdAt: now,
    updatedAt: now,
    ...(published ? { ...publishedColumns(kind, data, now), publishedSlug: slug } : {}),
  };
}

type PageInput = Pick<Content['pages'][number], 'parentId' | 'position' | 'slug' | 'visibility'> & {
  data: PageData;
  published: boolean;
  writtenAt: number;
};

export function pageRow({ data, published, writtenAt, ...page }: PageInput) {
  const valid = pageDataSchema.parse(data);
  return {
    ...page,
    id: crypto.randomUUID(),
    data: JSON.stringify(valid),
    createdAt: writtenAt,
    updatedAt: writtenAt,
    ...(published ? publishedColumns('page', valid, writtenAt) : {}),
  };
}
