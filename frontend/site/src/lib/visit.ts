import type { Visit } from '@portfolio/contract';
import { isLocale, withBase } from './paths';

export function countedPage(pathname: string, base: string): Omit<Visit, 'first'> | null {
  const root = withBase(base, '/').replace(/\/?$/, '/');
  const [locale, ...rest] = pathname.slice(root.length).split('/').filter(Boolean);
  return isLocale(locale) ? { locale, path: `/${rest.join('/')}` } : null;
}
