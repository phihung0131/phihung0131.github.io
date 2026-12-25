import { LOCALES, type Locale } from '@portfolio/contract';

const trimSlashes = (value: string) => value.replace(/^\/+|\/+$/g, '');

export function withBase(base: string, path: string): string {
  return `/${[trimSlashes(base), path.replace(/^\/+/, '')].filter(Boolean).join('/')}`;
}

/** Path of a file or page, including BASE_PATH. */
export const sitePath = (path: string) => withBase(import.meta.env.BASE_URL, path);

export const pagePath = (locale: Locale, ...segments: string[]) =>
  sitePath(`${[locale, ...segments].join('/')}/`);

export const homeSection = (locale: Locale, id: string) => `${pagePath(locale)}#${id}`;

export const otherLocale = (locale: Locale): Locale => (locale === 'vi' ? 'en' : 'vi');

export const isLocale = (value: string | undefined): value is Locale =>
  LOCALES.includes(value as Locale);

/** The same page in another language. Slugs are shared, so only the first segment changes. */
export function swapLocale(pathname: string, base: string, to: Locale): string {
  const root = withBase(base, '/').replace(/\/?$/, '/');
  const [, ...rest] = pathname.slice(root.length).split('/');
  return `${root}${[to, ...rest].join('/')}`;
}
