import { defineConfig, devices } from '@playwright/test';
import { withBase } from './src/lib/paths';

const basePath = withBase(process.env.BASE_PATH ?? '/', '/').replace(/\/?$/, '/');

/** Builds the demo content with the contact form switched on. The tests answer for the API. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:4322${basePath}`,
    channel: 'chrome',
    colorScheme: 'light',
    locale: 'vi-VN',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'pnpm run build && tsx scripts/serve.ts',
    url: `http://localhost:4322${basePath}vi/`,
    timeout: 240_000,
    env: {
      SITE_FIXTURE: '1',
      SITE_URL: 'http://localhost:4322',
      API_URL: 'http://localhost:8787',
      TURNSTILE_SITE_KEY: 'demo-site-key',
    },
  },
});
