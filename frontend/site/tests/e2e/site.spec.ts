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
    await page.addInitScript((theme) => localStorage.setItem('portfolio-theme', theme), theme);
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

test('the hero name clears the face and stays inside the window', async ({ page }) => {
  test.skip(isMobile(), 'Sets its own window sizes');
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.goto('vi/');
    const { collar, top, right, size } = await page.evaluate(async () => {
      const COLLAR = 0.48;
      await document.fonts.ready;
      const image = document.querySelector<HTMLImageElement>('[data-hero-photo] img');
      const name = document.querySelector<HTMLElement>('h1');
      if (!image || !name) throw new Error('The hero is incomplete');
      await image.decode();
      const box = image.getBoundingClientRect();
      const scale = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight);
      const drawn = image.naturalHeight * scale;
      const position = Number.parseFloat(
        getComputedStyle(image).objectPosition.split(' ')[1] ?? '',
      );
      const lines = Array.from(name.querySelectorAll('.mask > *'));
      const probe = document.createElement('i');
      probe.style.display = 'inline-block';
      lines[0]?.prepend(probe);
      const size = Number.parseFloat(getComputedStyle(name).fontSize);
      return {
        collar: box.top + (position / 100) * (box.height - drawn) + drawn * COLLAR,
        top: probe.getBoundingClientRect().bottom - size,
        right: Math.max(...lines.map((line) => line.getBoundingClientRect().right)),
        size,
      };
    });
    const window = `${width}x${height}`;
    expect.soft(top, `name below the collar at ${window}`).toBeGreaterThanOrEqual(collar - 1);
    expect.soft(right, `right edge at ${window}`).toBeLessThanOrEqual(width);
    expect.soft(size, `impact at ${window}`).toBeGreaterThan(width * 0.07);
  }
});

for (const theme of ['light', 'dark'])
  test(`the hero name has two clearly different colours in the ${theme} theme`, async ({
    page,
  }) => {
    await page.addInitScript((value) => localStorage.setItem('portfolio-theme', value), theme);
    await page.goto('vi/');
    const [onPage = '', onPhoto = '', paper = ''] = await page.evaluate(() => [
      ...Array.from(
        document.querySelectorAll('.hero-name'),
        (name) => getComputedStyle(name).color,
      ),
      getComputedStyle(document.documentElement).backgroundColor,
    ]);
    const channels = (color: string) => (color.match(/\d+/g) ?? []).map(Number);
    const difference = (a: string, b: string) =>
      Math.hypot(...channels(a).map((value, index) => value - (channels(b)[index] ?? 0)));
    expect(difference(onPage, onPhoto)).toBeGreaterThan(90);
    expect(difference(onPage, paper)).toBeGreaterThan(180);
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

test('logo frames are square and leave the titles aligned', async ({ page }) => {
  await page.goto('vi/');
  const frames = await page.$$eval('.logo', (logos) =>
    logos.map((logo) => {
      const { width, height } = logo.getBoundingClientRect();
      return `${width}x${height}`;
    }),
  );
  const size = isMobile() ? 56 : 72;
  expect(frames.length).toBeGreaterThan(1);
  expect(new Set(frames)).toEqual(new Set([`${size}x${size}`]));
  const titles = await page.$$eval(':is(#experience, #education, #activity) h3', (all) =>
    all.map((title) => title.getBoundingClientRect().left),
  );
  expect(new Set(titles).size).toBe(1);
});

test('the home link shows the mark and keeps the name from the settings', async ({ page }) => {
  await page.goto('vi/projects/');
  const home = page.getByRole('banner').getByRole('link', { name: 'Minh Khôi', exact: true });
  await expect(home.locator('svg')).toBeVisible();
  const box = await home.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  for (const file of ['favicon.svg', 'apple-touch-icon.png'])
    expect((await page.request.get(file)).ok(), file).toBe(true);
});

test('an award photo opens larger and gives the focus back', async ({ page }) => {
  await page.goto('vi/');
  const thumbnail = page.locator('#award .thumbnail');
  await expect(thumbnail).toHaveCount(1);
  await expect(thumbnail.locator('img')).toHaveAttribute('alt', /^Ảnh chụp giấy chứng nhận: ./);
  await thumbnail.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /^Ảnh chụp giấy chứng nhận/ });
  await expect(dialog.locator('.picture img')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(thumbnail).toBeFocused();
});

for (const network of ['slow', 'broken'])
  test(`an award photo is visible at once on a ${network} network`, async ({ page }) => {
    await page.goto('vi/');
    const thumbnail = page.locator('#award .thumbnail');
    await thumbnail.scrollIntoViewIfNeeded();
    await expect
      .poll(() => thumbnail.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.waitForLoadState('networkidle');
    const position = () =>
      page.locator('.header-bar').evaluate((bar) => bar.getBoundingClientRect().width);
    const before = await position();

    let requests = 0;
    await page.route(/\/_astro\/.*\.(avif|webp)/, async (route) => {
      requests++;
      if (network === 'broken') return route.abort();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.continue();
    });
    await thumbnail.click();
    const frame = page.locator('dialog[open] .photo-frame');
    await expect(frame.locator('.placeholder')).toBeInViewport({ timeout: 700 });
    const isDrawn = await frame.locator('.placeholder').evaluate((canvas: HTMLCanvasElement) => {
      const middle = [canvas.width / 2, canvas.height / 2] as const;
      return canvas.getContext('2d')?.getImageData(...middle, 1, 1).data[3] === 255;
    });
    expect(isDrawn).toBe(true);
    await expect(page.locator('dialog[open] button')).toBeInViewport({ timeout: 700 });
    const size = () => frame.evaluate((box) => `${box.clientWidth}x${box.clientHeight}`);
    const first = await size();
    expect(await position()).toBe(before);
    if (network === 'slow') {
      await expect(frame).toHaveAttribute('data-loaded', '');
    } else {
      await expect.poll(() => requests).toBeGreaterThan(0);
      await expect(frame).not.toHaveAttribute('data-loaded', '');
      await expect(frame.locator('.placeholder')).toBeVisible();
    }
    expect(await size()).toBe(first);
  });

test('text uses only the sizes of the type scale', async ({ page }) => {
  for (const path of ['vi/', 'vi/projects/', 'en/projects/ben-cang/', 'vi/blog/']) {
    await page.goto(path);
    const sizes = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found = new Set<string>();
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        if (!parent || !walker.currentNode.textContent?.trim()) continue;
        if (parent.closest('script, dialog, .hero-name')) continue;
        found.add(getComputedStyle(parent).fontSize);
      }
      return [...found];
    });
    expect(sizes.length, `${path}: ${sizes}`).toBeLessThanOrEqual(5);
  }
});

const unrevealed = (page: Page) =>
  page.$$eval('[data-reveal], [data-reveal] *', (elements) =>
    elements
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const { opacity, transform, clipPath } = getComputedStyle(element);
        const before = getComputedStyle(element, '::before');
        return (
          opacity !== '1' ||
          (transform !== 'none' && !element.closest('.row-accent, summary, .button')) ||
          (clipPath !== 'none' && !element.matches('.mask, .visually-hidden')) ||
          (element.matches('[data-reveal]') && before.transform !== 'none')
        );
      })
      .map((element) => element.outerHTML.slice(0, 100)),
  );

test('content is visible before, during a pause in and after scrolling', async ({ page }) => {
  await page.goto('vi/');
  expect(await unrevealed(page)).toEqual([]);
  const seen = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        window.addEventListener('scroll', () => {
          if (document.getAnimations().some((a) => a.playState === 'running')) resolve(true);
        });
      }),
  );
  await page.mouse.wheel(0, 700);
  await page.mouse.wheel(0, 700);
  expect(await seen, 'reveals play').toBe(true);
  await expect.poll(() => unrevealed(page)).toEqual([]);
  await page.evaluate(() => document.querySelector('#award')?.scrollIntoView());
  await expect.poll(() => unrevealed(page)).toEqual([]);
  await expect(page.locator('#award h2')).toBeInViewport();
});

test('reduced motion shows everything at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('vi/');
  await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState !== 'finished').length,
  );
  expect(running).toBe(0);
  expect(await unrevealed(page)).toEqual([]);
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
  await expect.poll(background).not.toBe(light);
  const dark = await background();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('en/projects/');
  expect(await background()).toBe(dark);
  await page.unroute('**/*.js');

  await page.reload();
  await page.locator('[data-theme-toggle]').click();
  await expect.poll(background).toBe(light);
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
  expect(await unrevealed(page)).toEqual([]);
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
