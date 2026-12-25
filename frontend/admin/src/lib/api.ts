import type {
  ApiError,
  AuditRecord,
  DeployState,
  EntryData,
  EntryKind,
  EntryRecord,
  ErrorCode,
  MediaRecord,
  MessageRecord,
  MissingTranslation,
  PageData,
  PageRecord,
  PageRevision,
  PageSummary,
  Published,
  SessionRecord,
  TranslateReply,
  TranslateRequest,
  Visibility,
  VisitStats,
} from '@portfolio/contract';

export type FailureCode = ErrorCode | 'network' | 'translation_quota';

export class ApiFailure extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
    readonly issues: { path: string; message: string }[] = [],
    readonly missing: MissingTranslation[] = [],
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
}

export type Me = {
  email: string;
  csrfToken: string;
  siteUrl: string;
  expiresAt: string;
};

let csrfToken = '';
let onSessionLost = () => {};

export function setSessionLostHandler(handler: () => void) {
  onSessionLost = handler;
}

const CODE_BY_STATUS: Record<number, ErrorCode> = {
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  413: 'too_large',
  429: 'rate_limited',
};

async function toFailure(response: Response): Promise<ApiFailure> {
  const body = (await response.json().catch(() => null)) as Partial<ApiError> | null;
  const error = body?.error;
  if (!error)
    return new ApiFailure(CODE_BY_STATUS[response.status] ?? 'internal', `HTTP ${response.status}`);
  const isQuota = error.code === 'translation_failed' && response.status === 503;
  const code = isQuota ? 'translation_quota' : error.code;
  return new ApiFailure(code, error.message, error.issues, error.missing);
}

function send(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json' });
  if (method !== 'GET') headers.set('X-CSRF-Token', csrfToken);
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json');
  return fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    signal,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  }).catch(() => {
    signal?.throwIfAborted();
    throw new ApiFailure('network', 'Network error');
  });
}

async function fetchMe(): Promise<Me | null> {
  const response = await send('GET', '/api/auth/me');
  if (response.status === 401) return null;
  if (!response.ok) throw await toFailure(response);
  const me = (await response.json()) as Me;
  csrfToken = me.csrfToken;
  return me;
}

async function call(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  let response = await send(method, path, body, signal);
  if (response.status === 403 && method !== 'GET') {
    const before = csrfToken;
    const me = await fetchMe();
    if (me && me.csrfToken !== before) response = await send(method, path, body, signal);
  }
  if (response.ok) return response;
  const failure = await toFailure(response);
  if (failure.code === 'unauthorized') onSessionLost();
  throw failure;
}

const json = async <T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> => (await call(method, path, body, signal)).json() as Promise<T>;
const empty = async (method: string, path: string, body?: unknown): Promise<void> => {
  await call(method, path, body);
};

const admin = '/api/admin';
type Save<T> = { version: number; data: T; translationConfirmed: boolean };

export const mediaUrl = (id: string) => `${admin}/media/${id}/file`;

export const api = {
  me: fetchMe,
  logout: () => empty('POST', '/api/auth/logout'),

  entries: {
    list: <K extends EntryKind>(kind: K) =>
      json<EntryRecord<K>[]>('GET', `${admin}/entries/${kind}`),
    create: <K extends EntryKind>(kind: K, data: EntryData<K>) =>
      json<EntryRecord<K>>('POST', `${admin}/entries/${kind}`, { data }),
    save: <K extends EntryKind>(kind: K, id: string, body: Save<EntryData<K>>) =>
      json<EntryRecord<K>>('PUT', `${admin}/entries/${kind}/${id}`, body),
    publish: <K extends EntryKind>(kind: K, id: string, version: number) =>
      json<Published<EntryRecord<K>>>('POST', `${admin}/entries/${kind}/${id}/publish`, {
        version,
      }),
    unpublish: <K extends EntryKind>(kind: K, id: string, version: number) =>
      json<Published<EntryRecord<K>>>('POST', `${admin}/entries/${kind}/${id}/unpublish`, {
        version,
      }),
    reorder: <K extends EntryKind>(kind: K, ids: string[]) =>
      json<EntryRecord<K>[]>('PUT', `${admin}/entries/${kind}/order`, { ids }),
    remove: (kind: EntryKind, id: string) => empty('DELETE', `${admin}/entries/${kind}/${id}`),
  },

  pages: {
    list: () => json<PageSummary[]>('GET', `${admin}/pages`),
    trash: () => json<PageSummary[]>('GET', `${admin}/pages/trash`),
    get: (id: string) => json<PageRecord>('GET', `${admin}/pages/${id}`),
    create: (body: { parentId: string | null; slug: string; data: PageData }) =>
      json<PageRecord>('POST', `${admin}/pages`, body),
    save: (id: string, body: Save<PageData>) =>
      json<PageRecord>('PUT', `${admin}/pages/${id}`, body),
    setSlug: (id: string, slug: string, version: number) =>
      json<PageRecord>('PUT', `${admin}/pages/${id}/slug`, { slug, version }),
    setVisibility: (id: string, visibility: Visibility, version: number) =>
      json<Published<PageRecord>>('PUT', `${admin}/pages/${id}/visibility`, {
        visibility,
        version,
      }),
    publish: (id: string, version: number) =>
      json<Published<PageRecord>>('POST', `${admin}/pages/${id}/publish`, { version }),
    unpublish: (id: string, version: number) =>
      json<Published<PageRecord>>('POST', `${admin}/pages/${id}/unpublish`, { version }),
    move: (id: string, body: { parentId: string | null; index: number; version: number }) =>
      json<PageSummary[]>('POST', `${admin}/pages/${id}/move`, body),
    revisions: (id: string) => json<PageRevision[]>('GET', `${admin}/pages/${id}/revisions`),
    revision: (id: string, revisionId: string) =>
      json<PageData>('GET', `${admin}/pages/${id}/revisions/${revisionId}`),
    restoreRevision: (id: string, revisionId: string, version: number) =>
      json<PageRecord>('POST', `${admin}/pages/${id}/restore-revision`, { revisionId, version }),
    remove: (id: string) => empty('DELETE', `${admin}/pages/${id}`),
    restore: (id: string) => json<PageRecord>('POST', `${admin}/pages/${id}/restore`),
    removePermanently: (id: string) => empty('DELETE', `${admin}/pages/${id}/permanent`),
  },

  media: {
    list: () => json<MediaRecord[]>('GET', `${admin}/media`),
    file: async ({ id, filename, mime }: MediaRecord) =>
      new File([await (await call('GET', mediaUrl(id))).blob()], filename, { type: mime }),
    upload: (file: File, width?: number, height?: number) => {
      const form = new FormData();
      form.set('file', file);
      if (width && height) {
        form.set('width', String(width));
        form.set('height', String(height));
      }
      return json<MediaRecord>('POST', `${admin}/media`, form);
    },
    setAlt: (id: string, alt: MediaRecord['alt']) =>
      json<MediaRecord>('PUT', `${admin}/media/${id}`, { alt }),
    remove: (id: string) => empty('DELETE', `${admin}/media/${id}`),
  },

  translate: (request: TranslateRequest, signal: AbortSignal) =>
    json<TranslateReply>('POST', `${admin}/translate`, request, signal),

  messages: {
    list: () => json<MessageRecord[]>('GET', `${admin}/messages`),
    setRead: (id: string, read: boolean) =>
      json<MessageRecord>('PUT', `${admin}/messages/${id}`, { read }),
    remove: (id: string) => empty('DELETE', `${admin}/messages/${id}`),
  },

  sessions: {
    list: () => json<SessionRecord[]>('GET', `${admin}/sessions`),
    revoke: (id: string) => empty('DELETE', `${admin}/sessions/${id}`),
  },
  visits: () => json<VisitStats>('GET', `${admin}/visits`),
  audit: () => json<AuditRecord[]>('GET', `${admin}/audit`),
  backup: async () => (await call('GET', `${admin}/backup`)).blob(),
  deploy: () => json<DeployState>('POST', `${admin}/deploy`),
};
