import {
  createPageSchema,
  ENTRY_KINDS,
  type EntryKind,
  SINGLETON_KINDS,
} from '@portfolio/contract';
import { z } from 'zod';
import { FILE_FIELDS, IMAGE_FIELDS } from '../../src/content/media-refs';
import { prepareMedia } from '../../src/media/store';
import { type Content, entryRow, pageRow } from './rows';

const MEDIA_FIELDS = [...IMAGE_FIELDS, ...FILE_FIELDS];

const contentSchema = z.strictObject(
  Object.fromEntries(
    ENTRY_KINDS.map((kind) => [kind, z.array(z.record(z.string(), z.unknown())).default([])]),
  ) as Record<EntryKind, z.ZodDefault<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>>>>,
);

type PageNode = { slug: string; data: unknown; children: PageNode[] };
const pageTreeSchema: z.ZodType<PageNode[]> = z.array(
  z.strictObject({
    slug: z.string(),
    data: z.unknown(),
    get children() {
      return pageTreeSchema.default([]);
    },
  }),
);

/** Gives each distinct file one record, however often it is used. */
class Files {
  readonly #prepared = new Map<string, ReturnType<typeof prepareMedia>>();
  constructor(readonly readFile: (name: string) => File) {}

  async idOf(field: string, name: string): Promise<string> {
    const prepared = this.#prepared.get(name) ?? prepareMedia(this.readFile(name));
    this.#prepared.set(name, prepared);
    const { row } = await prepared;
    if (IMAGE_FIELDS.includes(field) && !row.mime.startsWith('image/'))
      throw new Error(`${field} must be an image`);
    return row.id;
  }

  all = () => Promise.all(this.#prepared.values());
}

/** Replaces file names with media ids at every depth, because documents hold images too. */
async function withMediaIds(value: unknown, files: Files): Promise<unknown> {
  if (Array.isArray(value)) return Promise.all(value.map((item) => withMediaIds(item, files)));
  if (typeof value !== 'object' || value === null) return value;
  const fields = Object.entries(value).map(async ([field, child]) => {
    if (!MEDIA_FIELDS.includes(field) || child === null)
      return [field, await withMediaIds(child, files)];
    if (!Array.isArray(child)) return [field, await files.idOf(field, String(child))];
    return [field, await Promise.all(child.map((name) => files.idOf(field, String(name))))];
  });
  return Object.fromEntries(await Promise.all(fields));
}

function assertDistinct(slugs: string[], place: string): void {
  if (new Set(slugs).size < slugs.length) throw new Error(`${place} uses a slug twice`);
}

async function named<T>(name: string, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (cause) {
    throw new Error(`${name} is not valid`, { cause });
  }
}

async function readEntries(source: z.output<typeof contentSchema>, files: Files) {
  const rows: Content['entries'] = [];
  for (const kind of ENTRY_KINDS) {
    const list = source[kind];
    if ((SINGLETON_KINDS as readonly string[]).includes(kind) && list.length > 1)
      throw new Error(`${kind} can have one record only`);
    for (const [position, entry] of list.entries())
      rows.push(
        await named(`${kind}[${position}]`, async () =>
          entryRow(kind, position, await withMediaIds(entry, files), true),
        ),
      );
  }
  assertDistinct(
    rows.flatMap((row) => row.slug ?? []),
    'project',
  );
  return rows;
}

async function readPages(
  list: z.output<typeof pageTreeSchema>,
  files: Files,
  parentId: string | null = null,
  path = '',
): Promise<Content['pages']> {
  const rows: Content['pages'] = [];
  assertDistinct(
    list.map((page) => page.slug),
    `pages${path}`,
  );
  for (const [position, { slug, data, children }] of list.entries()) {
    const row = await named(`pages${path}/${slug}`, async () =>
      pageRow({
        ...createPageSchema.parse({ parentId, slug, data: await withMediaIds(data, files) }),
        position,
        visibility: 'public',
        published: true,
        writtenAt: Date.now(),
      }),
    );
    rows.push(row, ...(await readPages(children, files, row.id, `${path}/${slug}`)));
  }
  return rows;
}

/** Checks everything before anything is written. */
export async function buildContent(
  entries: unknown,
  pages: unknown,
  readFile: (name: string) => File,
): Promise<Content> {
  const files = new Files(readFile);
  return {
    entries: await readEntries(contentSchema.parse(entries), files),
    pages: await readPages(pageTreeSchema.parse(pages), files),
    messages: [],
    files: await files.all(),
  };
}
