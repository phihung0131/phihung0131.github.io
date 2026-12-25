import rss from '@astrojs/rss';
import type { Locale } from '@portfolio/contract';
import type { APIContext } from 'astro';
import { useStrings } from '../../i18n/strings';
import { latestPages, siteInfo } from '../../lib/content';
import { pagePath } from '../../lib/paths';
import { localePaths } from '../../lib/routes';

export const getStaticPaths = localePaths;

export function GET({ props, site }: APIContext<{ locale: Locale }>) {
  const { locale } = props;
  const { name, description } = siteInfo(locale);
  return rss({
    title: `${useStrings(locale).blog.title} – ${name}`,
    description: description || name,
    site: new URL(pagePath(locale, 'blog'), site).href,
    customData: `<language>${locale}</language>`,
    items: latestPages(locale).map(({ page, path }) => ({
      title: page.data.title[locale],
      description: page.data.excerpt[locale],
      link: new URL(pagePath(locale, 'blog', ...path), site).href,
      pubDate: new Date(page.publishedAt),
      categories: page.data.tags,
    })),
  });
}
