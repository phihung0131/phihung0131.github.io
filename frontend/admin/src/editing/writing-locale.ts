import { type Locale, localeSchema } from '@portfolio/contract';

/** The language the author writes in. The other one is translated from it. */
const KEY = 'writing-locale';

export const readWritingLocale = (): Locale =>
  localeSchema.catch('vi').parse(localStorage.getItem(KEY));
export const saveWritingLocale = (locale: Locale) => localStorage.setItem(KEY, locale);
