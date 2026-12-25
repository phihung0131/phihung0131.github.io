import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { LOCALES } from '@portfolio/contract';
import { preview } from 'astro';
import { readEnv } from '../src/lib/env';
import { withBase } from '../src/lib/paths';

/** Prints the built CV pages to dist/cv/<locale>.pdf. Run it after the build. */
const PORT = 4323;
const { basePath } = readEnv();
const server = await preview({ server: { port: PORT }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  await mkdir('dist/cv', { recursive: true });
  for (const locale of LOCALES) {
    const page = await browser.newPage({ colorScheme: 'light' });
    const url = `http://localhost:${server.port}${withBase(basePath, `${locale}/cv/`)}`;
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    if (!response?.ok()) throw new Error(`${url} returned HTTP ${response?.status()}`);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.pdf({
      path: `dist/cv/${locale}.pdf`,
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    });
    console.log(`Wrote dist/cv/${locale}.pdf`);
  }
} finally {
  await browser.close();
  await server.stop();
}
