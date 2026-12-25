import {
  type DocNode,
  isFilled,
  isLocalized,
  LOCALES,
  type Locale,
  type LocalizedText,
} from '@portfolio/contract';
import { isEqual } from '@/lib/equal';
import { translateDoc } from './doc';
import { placeOf, remember, translationState } from './memory';
import { translateText } from './text';
import type { Translate } from './translator';

type Localized = LocalizedText | { vi: DocNode; en: DocNode };
/** `replaces` marks text that the author wrote or corrected, so it needs a question first. */
export type Task = { field: string; to: Locale; replaces: boolean };

export const otherLocale = (locale: Locale): Locale => (locale === 'vi' ? 'en' : 'vi');

const changedLocales = (now: Localized, saved: Localized) =>
  LOCALES.filter((locale) => !isEqual(now[locale], saved[locale]));

function planField(
  place: (to: Locale) => string,
  now: Localized,
  saved: Localized | undefined,
  stale: Locale | null,
  writing: Locale,
) {
  const filled = LOCALES.filter((locale) => isFilled(now[locale]));
  const [only] = filled;
  if (!only) return null;
  if (filled.length === 1) {
    const to = otherLocale(only);
    // Text that was just removed on purpose does not come back.
    return saved && isFilled(saved[to]) ? null : { to, replaces: false };
  }
  const to = otherLocale(writing);
  const stateOf = (locale: Locale) =>
    translationState(place(locale), now[otherLocale(locale)], now[locale]);
  if (stateOf(to) === 'outdated') return { to, replaces: false };
  if (LOCALES.some((locale) => stateOf(locale) === 'current')) return null;
  if (!saved) return null;
  // A change in the other language is a correction by hand, so nothing follows from it.
  if (changedLocales(now, saved).includes(to)) return null;
  return stale === to || changedLocales(now, saved).length > 0 ? { to, replaces: true } : null;
}

type Saved = { data: object; staleLocale: Locale | null } | null;

/** True when only the language that the author does not write in was changed. */
export function isCorrection(data: object, record: Saved, writing: Locale): boolean {
  if (!record || record.staleLocale === writing) return false;
  const saved = new Map(Object.entries(record.data));
  const changed = Object.entries(data).flatMap(([field, value]) =>
    isLocalized(value) ? changedLocales(value as Localized, saved.get(field)) : [],
  );
  return changed.length > 0 && !changed.includes(writing);
}

/** What has to be translated before both languages say the same again. */
export function planTranslation(
  scope: string,
  data: object,
  record: Saved,
  writing: Locale,
): Task[] {
  const saved = new Map(Object.entries(record?.data ?? {}));
  return Object.entries(data).flatMap(([field, value]) => {
    if (!isLocalized(value)) return [];
    const stale = record?.staleLocale ?? null;
    const task = planField(
      (to) => placeOf(scope, field, to),
      value as Localized,
      saved.get(field),
      stale,
      writing,
    );
    return task ? [{ field, ...task }] : [];
  });
}

/**
 * Resolves once every task is done, to a change that puts the translations into the data of that
 * moment. The source language may have been edited meanwhile and stays as it is.
 */
export async function translateFields<D extends object>(
  scope: string,
  data: D,
  tasks: Task[],
  translators: Record<Locale, Translate>,
): Promise<(now: D) => D> {
  const values = new Map<string, Localized>(Object.entries(data));
  const done = await Promise.all(
    tasks.map(async ({ field, to }) => {
      const source = values.get(field)?.[otherLocale(to)] ?? '';
      const translated =
        typeof source === 'string'
          ? await translateText(source, translators[to])
          : await translateDoc(source, translators[to]);
      return { field, to, source, translated };
    }),
  );
  for (const { field, to, source, translated } of done)
    remember(placeOf(scope, field, to), source, translated);
  return (now) => {
    const next = new Map<string, Localized>(Object.entries(now));
    for (const { field, to, translated } of done)
      next.set(field, { ...next.get(field), [to]: translated } as Localized);
    return Object.fromEntries(next) as D;
  };
}
