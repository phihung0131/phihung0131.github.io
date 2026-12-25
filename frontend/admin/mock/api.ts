import {
  type ApiError,
  type EntryKind,
  type EntryRecord,
  type ErrorCode,
  entrySchemas,
  findMissingTranslations,
  type Locale,
  type MediaRecord,
  type PageData,
  type PageRecord,
  type PageSummary,
  pageDataSchema,
  translateSchema,
} from '@portfolio/contract';
import { isEqual } from '../src/lib/equal';
import { seedEntries, seedMessages, seedPages } from './seed';

/**
 * A small stand-in for the backend, for development and tests. It follows the rules that the
 * editor depends on: versions, missing and stale translations, reachability, and the trash.
 */

class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly details: Partial<ApiError['error']> = {},
  ) {
    super(code);
  }
}

type AnyRecord = EntryRecord | PageRecord;
type Body = Record<string, unknown> & { version: number };
type Revision = { id: string; pageId: string; createdAt: string; data: PageData };

const now = () => new Date().toISOString();
const deploy = { status: 'queued', message: 'Mock' } as const;

function staleAfter(before: AnyRecord, data: object): Locale | null {
  const changed = { vi: false, en: false };
  for (const [field, value] of Object.entries(data)) {
    const old = (before.data as Record<string, unknown>)[field];
    if (typeof value !== 'object' || value === null || !('vi' in value)) continue;
    for (const locale of ['vi', 'en'] as const)
      changed[locale] ||= !isEqual(value[locale], (old as typeof value)[locale]);
  }
  if (changed.vi === changed.en) return changed.vi ? null : before.staleLocale;
  const edited = changed.vi ? 'vi' : 'en';
  if (before.staleLocale === edited) return null;
  return edited === 'vi' ? 'en' : 'vi';
}

export function createMockApi({ signedIn = true } = {}) {
  let session = signedIn;
  let entries = seedEntries();
  let pages = seedPages();
  let trash: PageRecord[] = [];
  let messages = seedMessages();
  let media: MediaRecord[] = [];
  const files = new Map<string, Blob>();
  const revisions: Revision[] = [];

  const find = <T extends { id: string }>(list: T[], id: string | undefined): T => {
    const item = list.find((candidate) => candidate.id === id);
    if (!item) throw new Refusal(404, 'not_found');
    return item;
  };
  const checkVersion = (record: AnyRecord, version: number) => {
    if (record.version !== version) throw new Refusal(409, 'version_conflict');
  };
  const isLive = (page: PageRecord) => page.visibility === 'public' && page.status !== 'draft';
  const reachable = (page: PageRecord): boolean => {
    const parent = pages.find((item) => item.id === page.parentId);
    return isLive(page) && (!parent || reachable(parent));
  };
  const full = (page: PageRecord): PageRecord => ({
    ...page,
    title: page.data.title,
    icon: page.data.icon,
    reachable: reachable(page),
  });
  const summary = (page: PageRecord): PageSummary => {
    const { data: _data, ...rest } = full(page);
    return rest;
  };
  const view = (record: AnyRecord) => ('kind' in record ? record : full(record));

  function save(record: AnyRecord, body: Body, data: object) {
    checkVersion(record, body.version);
    const staleLocale = body.translationConfirmed ? null : staleAfter(record, data);
    if (!('kind' in record))
      revisions.unshift({
        id: crypto.randomUUID(),
        pageId: record.id,
        createdAt: now(),
        data: record.data,
      });
    Object.assign(record, {
      data,
      staleLocale,
      version: record.version + 1,
      updatedAt: now(),
      status: record.status === 'draft' ? 'draft' : 'modified',
    });
    return view(record);
  }

  function setPublished(record: AnyRecord, action: string | undefined, version: number) {
    checkVersion(record, version);
    if (action === 'publish') {
      const missing = findMissingTranslations('kind' in record ? record.kind : 'page', record.data);
      if (missing.length > 0) throw new Refusal(422, 'translation_missing', { missing });
      if (record.staleLocale) throw new Refusal(422, 'translation_stale');
    }
    const published = action === 'publish';
    record.version += 1;
    record.status = published ? 'published' : 'draft';
    record.publishedAt = published ? now() : null;
    return { record: view(record), deploy };
  }

  function parse(schema: (typeof entrySchemas)[EntryKind] | typeof pageDataSchema, data: unknown) {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    const issues = result.error.issues.map(({ path, message }) => ({
      path: path.join('.'),
      message,
    }));
    throw new Refusal(400, 'invalid_input', { issues });
  }

  function handleEntries(method: string, [kindName, id, action]: string[], body: Body) {
    const kind = kindName as EntryKind;
    const ofKind = () =>
      entries.filter((entry) => entry.kind === kind).sort((a, b) => a.position - b.position);
    if (method === 'GET') return ofKind();
    if (method === 'POST' && !id) {
      const data = parse(entrySchemas[kind], body.data) as EntryRecord['data'];
      const record: EntryRecord = {
        id: crypto.randomUUID(),
        kind,
        data,
        position: ofKind().length,
        status: 'draft',
        staleLocale: null,
        version: 1,
        createdAt: now(),
        updatedAt: now(),
        publishedAt: null,
      };
      entries.push(record);
      return record;
    }
    if (id === 'order') {
      const ids = body.ids as string[];
      for (const entry of ofKind()) entry.position = ids.indexOf(entry.id);
      return ofKind();
    }
    const record = find(entries, id);
    if (method === 'DELETE') {
      entries = entries.filter((entry) => entry !== record);
      return null;
    }
    if (method === 'PUT') return save(record, body, parse(entrySchemas[kind], body.data));
    return setPublished(record, action, body.version);
  }

  function handlePages(method: string, [id, action, revisionId]: string[], body: Body) {
    if (method === 'GET' && !id) return pages.map(summary);
    if (id === 'trash') return trash.map(summary);
    const siblings = (parentId: string | null) =>
      pages.filter((page) => page.parentId === parentId).sort((a, b) => a.position - b.position);
    const checkSlug = (slug: string, parentId: string | null, own?: string) => {
      if (siblings(parentId).some((page) => page.slug === slug && page.id !== own))
        throw new Refusal(409, 'slug_taken');
    };
    if (!id) {
      const parentId = body.parentId as string | null;
      const slug = String(body.slug);
      checkSlug(slug, parentId);
      const data = parse(pageDataSchema, body.data) as PageData;
      const page: PageRecord = {
        id: crypto.randomUUID(),
        parentId,
        slug,
        data,
        title: data.title,
        icon: data.icon,
        position: siblings(parentId).length,
        visibility: 'private',
        reachable: false,
        status: 'draft',
        staleLocale: null,
        version: 1,
        createdAt: now(),
        updatedAt: now(),
        publishedAt: null,
      };
      pages.push(page);
      return full(page);
    }
    if (action === 'restore' || action === 'permanent') {
      const page = find(trash, id);
      trash = trash.filter((item) => item !== page);
      if (action === 'permanent') return null;
      const parentId = pages.some((item) => item.id === page.parentId) ? page.parentId : null;
      Object.assign(page, { parentId, status: 'draft', visibility: 'private', publishedAt: null });
      pages.push(page);
      return full(page);
    }
    const page = find(pages, id);
    if (method === 'GET' && !action) return full(page);
    if (method === 'GET') {
      const own = revisions.filter((revision) => revision.pageId === id);
      if (revisionId) return find(own, revisionId).data;
      return own.map((item) => ({
        id: item.id,
        createdAt: item.createdAt,
        title: item.data.title,
      }));
    }
    if (method === 'DELETE') {
      const gone = new Set([id]);
      for (const item of [...pages, ...pages]) if (gone.has(item.parentId ?? '')) gone.add(item.id);
      trash.push(...pages.filter((item) => gone.has(item.id)));
      pages = pages.filter((item) => !gone.has(item.id));
      return null;
    }
    if (method === 'PUT' && !action)
      return save(page, body, parse(pageDataSchema, body.data) as PageData);
    if (action === 'publish' || action === 'unpublish')
      return setPublished(page, action, body.version);

    checkVersion(page, body.version);
    if (action === 'restore-revision')
      return save(page, body, find(revisions, String(body.revisionId)).data);
    if (action === 'slug') checkSlug(String(body.slug), page.parentId, page.id);
    page.version += 1;
    if (action === 'slug') page.slug = String(body.slug);
    if (action === 'visibility') {
      page.visibility = body.visibility as PageRecord['visibility'];
      return { record: full(page), deploy };
    }
    if (action === 'move') {
      const parentId = body.parentId as string | null;
      const order = siblings(parentId).filter((item) => item !== page);
      order.splice(Number(body.index), 0, page);
      page.parentId = parentId;
      order.forEach((item, position) => {
        item.position = position;
      });
      return pages.map(summary);
    }
    return full(page);
  }

  async function handleMedia(request: Request, id: string | undefined, isFile: boolean) {
    if (isFile) return new Response(files.get(find(media, id).id));
    if (request.method === 'GET') return media;
    if (request.method === 'POST') {
      const form = await request.formData();
      const file = form.get('file') as File;
      const record: MediaRecord = {
        id: crypto.randomUUID(),
        filename: file.name,
        mime: file.type,
        size: file.size,
        width: Number(form.get('width')) || null,
        height: Number(form.get('height')) || null,
        alt: { vi: '', en: '' },
        createdAt: now(),
      };
      files.set(record.id, file);
      media.unshift(record);
      return record;
    }
    const record = find(media, id);
    if (request.method === 'PUT') return Object.assign(record, await request.json());
    if (JSON.stringify([entries, pages, trash, revisions]).includes(record.id))
      throw new Refusal(409, 'in_use');
    media = media.filter((item) => item !== record);
    return null;
  }

  async function route(request: Request): Promise<unknown> {
    const { method } = request;
    const [area, name, ...rest] = new URL(request.url).pathname.split('/').slice(2);
    if (area === 'auth') {
      if (name === 'dev') {
        session = true;
        return new Response(null, { status: 302, headers: { Location: '/' } });
      }
      if (name === 'google')
        return new Response(null, { status: 302, headers: { Location: '/login?error=denied' } });
      if (name === 'logout') session = false;
      if (!session && name === 'me') throw new Refusal(401, 'unauthorized');
      return name === 'me' ? { email: 'owner@example.com', csrfToken: 'mock' } : null;
    }
    if (!session) throw new Refusal(401, 'unauthorized');
    if (method !== 'GET' && request.headers.get('X-CSRF-Token') !== 'mock')
      throw new Refusal(403, 'forbidden');
    if (name === 'translate') {
      const { to, segments } = translateSchema.parse(await request.json());
      return { segments: segments.map((segment) => `[${to}] ${segment}`) };
    }
    if (name === 'media') return handleMedia(request, rest[0], rest[1] === 'file');
    const body = (await request.json().catch(() => ({}))) as Body;
    if (name === 'entries') return handleEntries(method, rest, body);
    if (name === 'pages') return handlePages(method, rest, body);
    if (name === 'messages') {
      if (method === 'GET') return messages;
      const message = find(messages, rest[0]);
      if (method === 'PUT') return Object.assign(message, { read: body.read });
      messages = messages.filter((item) => item !== message);
      return null;
    }
    if (name === 'sessions')
      return [
        {
          id: 'current',
          userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/159.0 Safari/537.36',
          createdAt: now(),
          expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
          current: true,
        },
        {
          id: 'phone',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Version/19.0 Safari/604.1',
          createdAt: now(),
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
          current: false,
        },
      ];
    if (name === 'audit')
      return [
        { id: '1', action: 'auth.sign_in', target: 'owner@example.com', createdAt: now() },
        { id: '3', action: 'deploy.failed', target: 'GitHub answered 503', createdAt: now() },
        { id: '2', action: 'page.publish', target: 'ghi-chu', createdAt: now() },
      ];
    if (name === 'backup') return { entries, pages };
    if (name === 'deploy') return deploy;
    throw new Refusal(404, 'not_found');
  }

  return async function handle(request: Request): Promise<Response> {
    try {
      const result = await route(request);
      if (result instanceof Response) return result;
      return result === null ? new Response(null, { status: 204 }) : Response.json(result);
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      const body: ApiError = {
        error: { code: error.code, message: error.message, ...error.details },
      };
      return Response.json(body, { status: error.status });
    }
  };
}
