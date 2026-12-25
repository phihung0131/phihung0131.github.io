import type { EntryKind, Locale, Visibility } from '@portfolio/contract';
import { sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const contentColumns = {
  id: text().primaryKey(),
  position: integer().notNull(),
  data: text().notNull(),
  publishedData: text('published_data'),
  publishedMedia: text('published_media'),
  staleLocale: text('stale_locale').$type<Locale>(),
  version: integer().notNull().default(1),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  publishedAt: integer('published_at'),
  lastPublishedAt: integer('last_published_at'),
};

export const entries = sqliteTable(
  'entries',
  {
    ...contentColumns,
    kind: text().$type<EntryKind>().notNull(),
    slug: text(),
    publishedSlug: text('published_slug'),
  },
  (t) => [
    index('entries_kind_position').on(t.kind, t.position),
    uniqueIndex('entries_slug').on(t.kind, t.slug),
    uniqueIndex('entries_published_slug').on(t.kind, t.publishedSlug),
    uniqueIndex('entries_singleton').on(t.kind).where(sql`kind in ('profile', 'settings')`),
  ],
);

export const pages = sqliteTable(
  'pages',
  {
    ...contentColumns,
    parentId: text('parent_id').references((): AnySQLiteColumn => pages.id, {
      onDelete: 'set null',
    }),
    slug: text().notNull(),
    visibility: text().$type<Visibility>().notNull().default('private'),
    trashedAt: integer('trashed_at'),
  },
  (t) => [
    index('pages_parent').on(t.parentId),
    index('pages_trashed').on(t.trashedAt),
    uniqueIndex('pages_child_slug').on(t.parentId, t.slug).where(sql`trashed_at is null`),
    uniqueIndex('pages_space_slug').on(t.slug).where(sql`parent_id is null and trashed_at is null`),
  ],
);

export const pageRevisions = sqliteTable(
  'page_revisions',
  {
    id: text().primaryKey(),
    pageId: text('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    data: text().notNull(),
    staleLocale: text('stale_locale').$type<Locale>(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('page_revisions_page').on(t.pageId, t.createdAt)],
);

export const media = sqliteTable('media', {
  id: text().primaryKey(),
  filename: text().notNull(),
  mime: text().notNull(),
  size: integer().notNull(),
  width: integer(),
  height: integer(),
  altVi: text('alt_vi').notNull().default(''),
  altEn: text('alt_en').notNull().default(''),
  createdAt: integer('created_at').notNull(),
});

export const messages = sqliteTable(
  'messages',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull(),
    body: text().notNull(),
    locale: text().$type<Locale>().notNull(),
    read: integer({ mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('messages_created').on(t.createdAt)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text().primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    email: text().notNull(),
    userAgent: text('user_agent').notNull(),
    createdAt: integer('created_at').notNull(),
    lastSeenAt: integer('last_seen_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => [index('sessions_expires').on(t.expiresAt)],
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text().primaryKey(),
    action: text().notNull(),
    target: text().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('audit_log_created').on(t.createdAt)],
);

export const visitDays = sqliteTable('visit_days', {
  day: text().primaryKey(),
  visits: integer().notNull(),
  views: integer().notNull(),
  pages: integer().notNull(),
});

export const visitPages = sqliteTable(
  'visit_pages',
  {
    day: text().notNull(),
    path: text().notNull(),
    locale: text().$type<Locale>().notNull(),
    views: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.path, t.locale] })],
);
