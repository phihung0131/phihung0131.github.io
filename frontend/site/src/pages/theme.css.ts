import { LOCALES } from '@portfolio/contract';
import { accents, siteInfo } from '../lib/content';
import { nameCss } from '../lib/name';
import { themeCss } from '../lib/theme';

/** Values that come from the content. A file, because the security policy blocks style attributes. */
export function GET() {
  const names = LOCALES.map((l) => `:root:lang(${l}){${nameCss(siteInfo(l).name)}}`);
  return new Response([themeCss(accents.light, accents.dark), ...names].join('\n'), {
    headers: { 'Content-Type': 'text/css; charset=utf-8' },
  });
}
