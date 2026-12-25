import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const PAGES = [
  'vi/',
  'en/',
  'vi/projects/',
  'en/projects/ben-cang/',
  'vi/blog/',
  'vi/blog/kubernetes/trien-khai/',
  'en/blog/kubernetes/su-co/doc-bieu-do/mau-bien-ban/',
  'vi/cv/',
  '404.html',
];

const isMobile = () => test.info().project.name === 'mobile';

/** The policy in the page reports violations as console errors, so this also tests the CSP. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

for (const path of PAGES)
  test(`${path} loads cleanly, fits the screen and has large targets`, async ({ page }) => {
    const errors = collectErrors(page);
    for (const width of isMobile() ? [320, 390, 820] : [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: 'load' });
      await expect(page.locator('h1')).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
    const small = await page.$$eval('button, .button, .tap, nav a:not([data-toc] a)', (elements) =>
      elements
        .filter((element) => element.checkVisibility())
        .filter((element) => element.getBoundingClientRect().height < 43.5)
        .map((element) => element.outerHTML.slice(0, 120)),
    );
    expect(small).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const theme of ['light', 'dark'] as const)
  test(`pages meet WCAG 2.2 AA in the ${theme} theme`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((theme) => localStorage.setItem('theme', theme), theme);
    for (const path of PAGES) {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      const found = violations.map(
        ({ id, nodes }) => `${path} ${id}: ${nodes[0]?.html.slice(0, 160)}`,
      );
      expect.soft(found).toEqual([]);
    }
  });

const WINDOWS = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1366, 640],
  [1440, 900],
  [1550, 690],
  [1920, 1080],
  [2560, 1300],
] as const;

test('the hero name stays clear of the portrait and fits its column', async ({ page }) => {
  test.skip(isMobile(), 'Sets its own window sizes');
  test.slow();
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.goto('vi/');
    await page.evaluate(() => document.fonts.ready);
    const photo = await page.locator('.hero-photo').boundingBox();
    const letters = await page.locator('h1').evaluate((name) => {
      const range = document.createRange();
      range.selectNodeContents(name);
      const { left, right, top } = range.getBoundingClientRect();
      return { left, right, top, size: Number.parseFloat(getComputedStyle(name).fontSize) };
    });
    const actions = await page.locator('.hero .button').last().boundingBox();
    if (!photo || !actions) throw new Error('The hero is incomplete');
    const window = `${width}x${height}`;
    const beside = letters.right <= photo.x;
    const below = letters.top >= photo.y + photo.height;
    expect.soft(beside || below, `name clear of the portrait at ${window}`).toBe(true);
    expect.soft(letters.right, `right edge at ${window}`).toBeLessThanOrEqual(width);
    expect.soft(letters.size, `impact at ${window}`).toBeGreaterThan(width * 0.055);
    if (width >= 1024) {
      const bottom = Math.max(actions.y + actions.height, photo.y + photo.height);
      expect.soft(bottom, `fits the first screen at ${window}`).toBeLessThanOrEqual(height);
    }
  }
});

test('all home sections share the same columns and heading size', async ({ page }) => {
  test.skip(isMobile(), 'Small screens have one column');
  await page.goto('vi/');
  const layout = await page.$$eval('main .section-body', (sections) =>
    sections.map((section) => {
      const [head, body] = section.children;
      const heading = head?.querySelector('h2');
      return [
        head?.getBoundingClientRect().left,
        body?.getBoundingClientRect().left,
        heading && getComputedStyle(heading).fontSize,
      ].join();
    }),
  );
  expect(layout.length).toBeGreaterThan(8);
  expect(new Set(layout).size).toBe(1);
});

test('the other certificates open without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('vi/');
  const items = page.locator('#certificate li');
  await expect(items.filter({ visible: true })).toHaveCount(6);
  await page.locator('#certificate summary').click();
  await expect(items.filter({ visible: true })).toHaveCount(await items.count());
  await context.close();
});

test('every internal link leads to a page', async ({ page, request }) => {
  test.skip(isMobile(), 'Same links on every screen');
  const seen = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    const links = await page.$$eval('a[href]', (anchors) =>
      anchors.map((a) => (a as HTMLAnchorElement).href.split('#')[0] ?? ''),
    );
    // The PDF files are written by cv:pdf, after the build.
    for (const link of links)
      if (link.startsWith('http://localhost:4322') && !link.endsWith('.pdf')) seen.add(link);
  }
  for (const link of seen) expect((await request.get(link)).status(), link).toBe(200);
});

test('the entry page follows the browser language, then the earlier choice', async ({ page }) => {
  await page.goto('');
  await expect(page).toHaveURL(/\/vi\/$/);
  await page.locator('[data-switch-language]').click();
  await expect(page).toHaveURL(/\/en\/$/);
  await page.goto('');
  await expect(page).toHaveURL(/\/en\/$/);
});

test('switching language keeps the page', async ({ page }) => {
  await page.goto('vi/blog/kubernetes/trien-khai/');
  await page.locator('[data-switch-language]').click();
  await expect(page).toHaveURL(/\/en\/blog\/kubernetes\/trien-khai\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Deploying without downtime');
});

test('the site opens in light mode and remembers the choice of the visitor', async ({ page }) => {
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('vi/');
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  expect(await background()).toBe(light);

  await page.locator('[data-theme-toggle]').click();
  const dark = await background();
  expect(dark).not.toBe(light);
  await page.emulateMedia({ colorScheme: 'light' });
  // Stops before the page scripts run, so this also shows that there is no flash.
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('en/projects/');
  expect(await background()).toBe(dark);
  await page.unroute('**/*.js');

  await page.reload();
  await page.locator('[data-theme-toggle]').click();
  await page.reload();
  expect(await background()).toBe(light);
});

test('search opens from the keyboard and finds pages in the current language', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('vi/');
  await page.keyboard.press('Control+k');
  const dialog = page.locator('#search');
  await expect(dialog.getByRole('link', { name: 'Kinh nghiệm' })).toBeVisible();
  await page.keyboard.type('sẵn sàng');
  const result = dialog.locator('[data-search-results] a', {
    hasText: 'Triển khai không gián đoạn',
  });
  await expect(result).toBeVisible();
  for (const link of await dialog.locator('[data-search-results] a').all())
    expect(await link.getAttribute('href')).toContain('/vi/');
  await result.click();
  await expect(page).toHaveURL(/\/vi\/blog\/kubernetes\/trien-khai\/$/);
  await page.keyboard.press('Control+k');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test('the page tree is a drawer on small screens and a column on large ones', async ({ page }) => {
  await page.goto('vi/blog/kubernetes/su-co/');
  const tree = page.getByRole('navigation', { name: 'Cây trang' });
  if (isMobile()) {
    await expect(tree).toBeHidden();
    await page.locator('[data-open-tree]').click();
  }
  await expect(tree.locator('[aria-current="page"]')).toHaveText('Xử lý sự cố');
  const child = tree.getByRole('link', { name: 'Mẫu biên bản sự cố' });
  await expect(child).toBeHidden();
  await tree.getByRole('button', { name: 'Trang con của Đọc biểu đồ dưới áp lực' }).click();
  await expect(child).toBeVisible();
  if (isMobile()) {
    await page.keyboard.press('Escape');
    await expect(tree).toBeHidden();
    await expect(page.locator('[data-open-tree]')).toBeFocused();
  } else {
    await child.click();
    await expect(page.locator('h1')).toHaveText('Mẫu biên bản sự cố');
  }
});

test('the menu works on small screens', async ({ page }) => {
  test.skip(!isMobile(), 'Large screens show the links');
  await page.goto('vi/');
  await page.locator('[data-open-dialog="menu"]').click();
  await page.locator('#menu').getByRole('link', { name: 'Dự án' }).click();
  await expect(page).toHaveURL(/\/vi\/#project$/);
  await expect(page.locator('#project h2')).toBeInViewport();
});

test('projects can be filtered, and the filter can be shared', async ({ page }) => {
  await page.goto('en/projects/');
  await page.getByRole('button', { name: 'PostgreSQL' }).click();
  await expect(page.locator('[data-filter-status]')).toHaveText('2 projects');
  await expect(page.getByRole('link', { name: 'Heartbeat' })).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-filter-status]')).toHaveText('2 projects');
});

test('without JavaScript the content and navigation stay available', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('');
  await page.getByRole('link', { name: 'Tiếng Việt' }).click();
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Blog' }).first()).toBeVisible();
  await expect(page.locator('#contact').getByRole('link', { name: /Zalo/ })).toBeVisible();
  await page.goto('vi/blog/kubernetes/');
  await expect(page.getByRole('link', { name: 'Mẫu biên bản sự cố' })).toBeVisible();
  await context.close();
});

test.describe('contact form', () => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
  };

  test.beforeEach(async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'window.turnstile={render:(e,o)=>{o.callback("token");return "1"},reset:()=>{}}',
      }),
    );
    await page.goto('en/#contact');
  });

  const fill = async (page: Page) => {
    await page.getByLabel('Full name').fill('  Demo Visitor ');
    await page.getByLabel('Your email').fill('visitor@example.com');
    await page.getByRole('textbox', { name: 'Message' }).fill('A message for the test.');
  };
  const status = (page: Page) => page.locator('[data-form-status]');

  test('reports missing fields', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    await expect(page.getByLabel('Full name')).toBeFocused();
  });

  test('sends the agreed message', async ({ page }) => {
    let body: unknown;
    await page.route('**/api/public/contact', (route) => {
      if (route.request().method() === 'POST') body = route.request().postDataJSON();
      return route.fulfill({ status: 204, headers: cors });
    });
    await fill(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status(page)).toHaveAttribute('data-state', 'success');
    expect(body).toEqual({
      name: 'Demo Visitor',
      email: 'visitor@example.com',
      body: 'A message for the test.',
      locale: 'en',
      turnstileToken: 'token',
    });
  });

  test('the bot check can load after a first failure', async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', (route) => route.abort(), {
      times: 1,
    });
    await page.route('**/api/public/contact', (route) =>
      route.fulfill({ status: 204, headers: cors }),
    );
    await page.getByLabel('Full name').focus();
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    await fill(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status(page)).toHaveAttribute('data-state', 'success');
  });

  test('explains a rate limit and keeps the text', async ({ page }) => {
    await page.route('**/api/public/contact', (route) =>
      route.fulfill({
        status: 429,
        headers: cors,
        json: { error: { code: 'rate_limited', message: '' } },
      }),
    );
    await fill(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status(page)).toContainText('several messages');
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
      'A message for the test.',
    );
  });
});
