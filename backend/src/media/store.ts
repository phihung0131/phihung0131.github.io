import { MEDIA_LIMITS, type MediaRecord } from '@portfolio/contract';
import { and, desc, eq, sql } from 'drizzle-orm';
import { type Db, isoTime } from '../db/client';
import { media } from '../db/schema';
import type { Env } from '../env';
import { ApiFailure, invalidInput, notFound, tooLarge } from '../lib/errors';
import { cleanFile, detectType, UncleanFile } from './clean';

type MediaRow = typeof media.$inferSelect;

export const toMediaRecord = ({ altVi, altEn, createdAt, ...row }: MediaRow): MediaRecord => ({
  ...row,
  alt: { vi: altVi, en: altEn },
  createdAt: isoTime(createdAt),
});

export async function listMedia(db: Db): Promise<MediaRecord[]> {
  const rows = await db.select().from(media).orderBy(desc(media.createdAt));
  return rows.map(toMediaRecord);
}

const unsupported = (message: string) => new ApiFailure(415, 'unsupported_media', message);

function clean(bytes: Uint8Array) {
  const mime = detectType(bytes);
  if (!mime) throw unsupported('Only PNG, JPEG, WebP, AVIF and PDF files are accepted');
  try {
    return { mime, ...cleanFile(mime, bytes) };
  } catch (error) {
    throw error instanceof UncleanFile ? unsupported(error.message) : error;
  }
}

const cleanName = (name: string) =>
  name
    .replace(/[\p{Cc}\p{Cf}/\\]/gu, '')
    .trim()
    .slice(0, 160) || 'file';

type PixelSize = { width: number | null; height: number | null };

/** Checks and cleans a file. Writes nothing. `browserSize` fills in what the format hides. */
export async function prepareMedia(
  file: File,
  browserSize: PixelSize = { width: null, height: null },
): Promise<{ row: MediaRow; bytes: Uint8Array }> {
  if (file.size === 0) throw invalidInput('The file is empty');
  if (file.size > MEDIA_LIMITS.maxBytes) throw tooLarge();
  const { bytes, mime, width, height } = clean(new Uint8Array(await file.arrayBuffer()));
  const isImage = mime !== 'application/pdf';
  const row: MediaRow = {
    id: crypto.randomUUID(),
    filename: cleanName(file.name),
    mime,
    size: bytes.length,
    width: isImage ? (width ?? browserSize.width) : null,
    height: isImage ? (height ?? browserSize.height) : null,
    altVi: '',
    altEn: '',
    createdAt: Date.now(),
  };
  return { row, bytes };
}

export async function storeMedia(
  env: Env,
  db: Db,
  file: File,
  browserSize: PixelSize,
): Promise<MediaRecord> {
  const { row, bytes } = await prepareMedia(file, browserSize);
  await env.MEDIA.put(row.id, bytes);
  try {
    await db.insert(media).values(row);
  } catch (error) {
    await env.MEDIA.delete(row.id);
    throw error;
  }
  return toMediaRecord(row);
}

export async function changeAlt(db: Db, id: string, alt: MediaRecord['alt']): Promise<MediaRecord> {
  const [row] = await db
    .update(media)
    .set({ altVi: alt.vi, altEn: alt.en })
    .where(eq(media.id, id))
    .returning();
  if (!row) throw notFound();
  return toMediaRecord(row);
}

/** Searches drafts, published copies, the trash and revisions, in the same statement that deletes. */
export async function deleteMedia(env: Env, db: Db, id: string): Promise<void> {
  const unused = sql`not exists (
      select 1 from entries where instr(data, ${id}) or instr(published_data, ${id}))
    and not exists (
      select 1 from pages where instr(data, ${id}) or instr(published_data, ${id}))
    and not exists (select 1 from page_revisions where instr(data, ${id}))`;
  const removed = await db
    .delete(media)
    .where(and(eq(media.id, id), unused))
    .returning({ id: media.id });
  if (removed.length === 0) {
    const [row] = await db.select({ id: media.id }).from(media).where(eq(media.id, id));
    if (!row) throw notFound();
    throw new ApiFailure(409, 'in_use', 'This file is still used, possibly in an old revision');
  }
  await env.MEDIA.delete(id);
}

const FILE_POLICY =
  "default-src 'none'; style-src 'unsafe-inline'; sandbox; frame-ancestors 'none'";

export async function serveMedia(env: Env, db: Db, id: string): Promise<Response> {
  const [row] = await db.select().from(media).where(eq(media.id, id));
  const body = row && (await env.MEDIA.get(id, 'stream'));
  if (!row || !body) throw notFound();
  const disposition = row.mime.startsWith('image/') ? 'inline' : 'attachment';
  const encodedName = encodeURIComponent(row.filename.toWellFormed()).replace(
    /['()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new Response(body, {
    headers: {
      'Content-Type': row.mime,
      'Content-Length': String(row.size),
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodedName}`,
      'Content-Security-Policy': FILE_POLICY,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
