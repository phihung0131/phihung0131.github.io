import { expect, type Page, test } from '@playwright/test';
import type { Visit } from '@portfolio/contract';

const API = 'http://localhost:8787';
const DAY = 86_400_000;

const looksHuman = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }),
  );

async function record(page: Page, answer: 'ok' | 'fail' = 'ok') {
  const visits: Visit[] = [];
  await page.route(`${API}/api/public/visits`, async (route) => {
    if (route.request().method() === 'POST') visits.push(route.request().postDataJSON());
    if (answer === 'fail') return route.abort();
    return route.fulfill({
      status: 204,
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
    });
  });
  return visits;
}

const settle = (page: Page) => page.waitForTimeout(2500);

test('each page counts once, and only the first page of a tab starts a visit', async ({ page }) => {
  await looksHuman(page);
  const visits = await record(page);
  await page.goto('vi/');
  await expect.poll(() => visits).toEqual([{ path: '/', locale: 'vi', first: true }]);
  await page.locator('#project .row-link').first().click();
  await expect(page).toHaveURL(/\/vi\/projects\/.+/);
  await expect.poll(() => visits.length).toBe(2);
  await settle(page);
  expect(visits).toHaveLength(2);
  expect(visits[1]?.path).toMatch(/^\/projects\/[a-z0-9-]+$/);
  expect(visits[1]?.first).toBe(false);
  await page.goBack();
  await expect.poll(() => visits.length).toBe(3);
  expect(visits[2]).toEqual({ path: '/', locale: 'vi', first: false });
});

test('automated browsers and visitors who refuse tracking are not counted', async ({ page }) => {
  const visits = await record(page);
  await page.goto('vi/');
  await settle(page);
  await looksHuman(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true }),
  );
  await page.goto('en/');
  await settle(page);
  expect(visits).toEqual([]);
});

test('the 404 page is not counted', async ({ page }) => {
  await looksHuman(page);
  const visits = await record(page);
  await page.goto('404.html');
  await settle(page);
  expect(visits).toEqual([]);
});

test('the owner page excludes this browser until the mark ends or is removed', async ({ page }) => {
  await looksHuman(page);
  const visits = await record(page);
  await page.route(`${API}/`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Admin</title>' }),
  );
  const mark = async (fragment: string) => {
    await page.goto(`owner/#${fragment}`);
    await expect(page).toHaveURL(`${API}/`);
  };
  const stored = () => page.evaluate(() => localStorage.getItem('owner-until'));

  await mark(`until=${Date.now() + 30 * DAY}`);
  await page.goto('vi/');
  await settle(page);
  expect(visits).toEqual([]);

  const before = await stored();
  await mark('until=https://example.com');
  await page.goto('vi/');
  expect(await stored()).toBe(before);

  await page.evaluate(() => localStorage.setItem('owner-until', String(Date.now() - 1)));
  await page.goto('en/');
  await expect.poll(() => visits.length).toBe(1);

  await mark(`until=${Date.now() + 30 * DAY}`);
  await mark('until=0');
  await page.goto('vi/');
  expect(await stored()).toBeNull();
  await expect.poll(() => visits.length).toBe(2);
});

test('a failed request leaves the page alone', async ({ page }) => {
  await looksHuman(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const visits = await record(page, 'fail');
  await page.goto('vi/');
  await expect.poll(() => visits.length).toBe(1);
  await expect(page.locator('h1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the owner page returns to the admin app when storage is blocked', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  await page.route(`${API}/`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Admin</title>' }),
  );
  await page.goto(`owner/#until=${Date.now() + DAY}`);
  await expect(page).toHaveURL(`${API}/`);
});
