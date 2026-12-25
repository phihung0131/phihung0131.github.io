import { z } from 'zod';
import { type Locale, localeSchema, type PublishStatus } from './common';
import type { CollectionKind, EntryData, EntryKind } from './entries';
import type { PageData, Visibility } from './pages';
import type { MissingTranslation } from './publish';

/* ---------- Errors ---------- */

export const ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'not_found',
  'invalid_input',
  'version_conflict',
  'slug_taken',
  'translation_missing',
  'translation_stale',
  'in_use',
  'too_large',
  'unsupported_media',
  'rate_limited',
  'captcha_failed',
  'translation_failed',
  'internal',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export type ApiError = {
  error: {
    code: ErrorCode;
    message: string;
    issues?: { path: string; message: string }[];
    missing?: MissingTranslation[];
  };
};

/* ---------- Admin records ---------- */

type RecordBase = {
  id: string;
  status: PublishStatus;
  /** Language that has not been updated since the other one changed. Blocks publishing. */
  staleLocale: Locale | null;
  /** Send back on every write. A mismatch returns version_conflict. */
  version: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};
export type EntryRecord<K extends EntryKind = EntryKind> = RecordBase & {
  kind: K;
  position: number;
  data: EntryData<K>;
};
export type PageSummary = RecordBase & {
  parentId: string | null;
  position: number;
  slug: string;
  title: PageData['title'];
  icon: string;
  visibility: Visibility;
  /** True only when this page and every ancestor are public and published. */
  reachable: boolean;
};
export type PageRecord = PageSummary & { data: PageData };
export type PageRevision = { id: string; createdAt: string; title: PageData['title'] };
export type MediaRecord = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: { vi: string; en: string };
  createdAt: string;
};
export type MessageRecord = {
  id: string;
  name: string;
  email: string;
  body: string;
  locale: Locale;
  read: boolean;
  createdAt: string;
};
export type AuditRecord = {
  id: string;
  action: string;
  target: string;
  createdAt: string;
};
export type SessionRecord = {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};
export type DeployState = { status: 'queued' | 'failed' | 'not_configured'; message: string };
export type Published<T> = { record: T; deploy: DeployState };

/* ---------- Request bodies ---------- */

/** `data` is validated with entrySchemas[kind] or pageDataSchema. */
export const saveSchema = z.strictObject({
  version: z.number().int(),
  data: z.unknown(),
  /** The author confirms that the language they did not edit is still correct. */
  translationConfirmed: z.boolean().default(false),
});
export const versionSchema = z.strictObject({ version: z.number().int() });
export const reorderSchema = z.strictObject({ ids: z.array(z.uuid()).max(500) });

/**
 * Machine translation. Each segment is one text block in plain text or with
 * numbered tags such as <1>bold</1> for inline marks, and the reply has the same number of segments in the same order.
 */
export const TRANSLATE_LIMITS = { segments: 40, characters: 6000 } as const;
export const translateSchema = z
  .strictObject({
    from: localeSchema,
    to: localeSchema,
    segments: z.array(z.string().min(1).max(6000)).min(1).max(TRANSLATE_LIMITS.segments),
  })
  .refine((v) => v.from !== v.to, 'Languages must differ')
  .refine(
    (v) => v.segments.reduce((sum, s) => sum + s.length, 0) <= TRANSLATE_LIMITS.characters,
    'Too much text in one request',
  );
export type TranslateRequest = z.infer<typeof translateSchema>;
export type TranslateReply = { segments: string[] };

export const contactMessageSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(200),
  body: z.string().trim().min(10).max(4000),
  locale: localeSchema,
  turnstileToken: z.string().min(1).max(2048),
});
export type ContactMessage = z.infer<typeof contactMessageSchema>;

export const MEDIA_LIMITS = {
  /** Receiving the bytes is the main CPU cost, and Workers Free allows 10 ms per request. */
  maxBytes: 4 * 1024 * 1024,
  /** SVG is converted to PNG in the browser before upload. */
  types: ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'application/pdf'],
} as const;

/* ---------- Build snapshot ---------- */

type PublicEntry<K extends EntryKind> = { id: string; data: EntryData<K> };
export type PublicPage = {
  id: string;
  parentId: string | null;
  position: number;
  slug: string;
  data: PageData;
  publishedAt: string;
  updatedAt: string;
};
/** Published content only. Private pages and drafts never enter this object. */
export type SiteSnapshot = {
  generatedAt: string;
  profile: EntryData<'profile'> | null;
  settings: EntryData<'settings'> | null;
  collections: { [K in CollectionKind]: PublicEntry<K>[] };
  pages: PublicPage[];
  /** Only media referenced by the content above. */
  media: MediaRecord[];
};
