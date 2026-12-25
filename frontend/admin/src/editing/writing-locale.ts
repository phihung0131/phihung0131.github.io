import { type Locale, localeSchema } from '@portfolio/contract';

const KEY = 'writing-locale';

export const readWritingLocale = (): Locale =>
  localeSchema.catch('vi').parse(localStorage.getItem(KEY));
export const saveWritingLocale = (locale: Locale) => localStorage.setItem(KEY, locale);
