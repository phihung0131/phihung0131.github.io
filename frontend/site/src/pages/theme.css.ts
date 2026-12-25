import { LOCALES } from '@portfolio/contract';
import { accents, projects, siteInfo } from '../lib/content';
import { nameCss } from '../lib/name';
import { themeCss } from '../lib/theme';

export function GET() {
  const names = LOCALES.map((l) => `:root:lang(${l}){${nameCss(siteInfo(l).name)}}`);
  const titles = projects.map(
    ({ slug }) => `[data-transition="project-${slug}"]{view-transition-name:project-${slug}}`,
  );
  return new Response([themeCss(accents.light, accents.dark), ...names, ...titles].join('\n'), {
    headers: { 'Content-Type': 'text/css; charset=utf-8' },
  });
}
