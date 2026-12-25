import type { APIContext } from 'astro';
import { sitePath } from '../lib/paths';

export function GET({ site }: APIContext) {
  const sitemap = new URL(sitePath('sitemap-index.xml'), site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`);
}
