import { findMissingTranslations, isFilled, isLocalized, type Locale } from '@portfolio/contract';
import { type SQL, sql } from 'drizzle-orm';
import { ApiFailure } from '../lib/errors';

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Returns the language that fell behind after an edit.
 * Filling in an empty language is catching up, so it never makes the other one stale.
 */
export function nextStaleLocale(
  previous: { data: object; staleLocale: Locale | null },
  data: object,
  confirmed: boolean,
): Locale | null {
  if (confirmed) return null;
  const changed = { vi: false, en: false };
  const outdated = { vi: false, en: false };
  const before = new Map(Object.entries(previous.data));
  for (const [field, after] of Object.entries(data)) {
    const old: unknown = before.get(field);
    if (!isLocalized(after) || !isLocalized(old)) continue;
    const vi = !isSame(old.vi, after.vi);
    const en = !isSame(old.en, after.en);
    changed.vi ||= vi;
    changed.en ||= en;
    if (isFilled(old.vi) && isFilled(old.en)) {
      outdated.vi ||= en;
      outdated.en ||= vi;
    }
  }
  if (changed.vi === changed.en) return changed.vi ? null : previous.staleLocale;
  const edited: Locale = changed.vi ? 'vi' : 'en';
  const other: Locale = changed.vi ? 'en' : 'vi';
  if (previous.staleLocale === edited) return null;
  return outdated[other] ? other : previous.staleLocale;
}

/** Text equal to the published copy passed the publishing rules, so nothing in it is outdated. */
export const staleUnlessPublished = (text: string, staleLocale: Locale | null): SQL =>
  sql`case when published_data = ${text} then null else ${staleLocale} end`;

export function assertTranslated(kind: string, data: object, staleLocale: Locale | null): void {
  const missing = findMissingTranslations(kind, data);
  if (missing.length > 0)
    throw new ApiFailure(422, 'translation_missing', 'Fill in both languages before publishing', {
      missing,
    });
  if (staleLocale)
    throw new ApiFailure(
      422,
      'translation_stale',
      `Update or confirm the "${staleLocale}" text before publishing`,
    );
}
