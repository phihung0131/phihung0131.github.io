import { createHash } from 'node:crypto';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { content } from './integrations/content';
import { readEnv } from './src/lib/env';
import { themeScript } from './src/lib/theme-script';

const isSync = process.argv.includes('check') || process.argv.includes('sync');
const env = readEnv(isSync ? { SITE_FIXTURE: '1' } : process.env);

const sha256 = (value: string) =>
  `sha256-${createHash('sha256').update(value).digest('base64')}` as const;
const only = (...sources: (string | false | null)[]) => sources.filter(Boolean).join(' ');

const TURNSTILE = 'https://challenges.cloudflare.com';
const hasForm = env.apiUrl && env.turnstileSiteKey;

export default defineConfig({
  site: env.siteUrl,
  base: env.basePath,
  trailingSlash: 'always',
  integrations: [
    content({ fixture: env.fixture, apiUrl: env.apiUrl }),
    sitemap({
      filter: (page) => /\/(vi|en)\//.test(new URL(page).pathname),
      i18n: { defaultLocale: 'vi', locales: { vi: 'vi', en: 'en' } },
    }),
  ],
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "img-src 'self'",
        "font-src 'self'",
        `form-action 'none'`,
        `frame-src ${hasForm ? TURNSTILE : "'none'"}`,
        `connect-src ${only("'self'", hasForm && env.apiUrl, env.analyticsToken && 'https://cloudflareinsights.com')}`,
      ],
      scriptDirective: {
        hashes: [sha256(themeScript)],
        resources: [
          "'self'",
          // Pagefind compiles its search index reader from WebAssembly.
          "'wasm-unsafe-eval'",
          ...(hasForm ? [TURNSTILE] : []),
          ...(env.analyticsToken ? ['https://static.cloudflareinsights.com'] : []),
        ],
      },
      styleDirective: { resources: ["'self'"] },
    },
  },
  // Articles are highlighted in lib/highlight.ts, without style attributes.
  markdown: { syntaxHighlight: false },
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
});
