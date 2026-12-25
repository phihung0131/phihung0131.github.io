import { visitSchema } from '@portfolio/contract';
import { expect, test } from 'vitest';
import { readOwnerTime } from '../../src/lib/owner-mark';
import { countedPage } from '../../src/lib/visit';

test.each([
  ['/vi/', '/', 'vi', '/'],
  ['/en/projects/ben-cang/', '/', 'en', '/projects/ben-cang'],
  ['/name/vi/', '/name/', 'vi', '/'],
  ['/name/en/blog/kubernetes/trien-khai/', '/name/', 'en', '/blog/kubernetes/trien-khai'],
])('%s is counted without base path and language', (pathname, base, locale, path) => {
  const page = countedPage(pathname, base);
  expect(page).toEqual({ locale, path });
  expect(visitSchema.safeParse({ ...page, first: true }).success).toBe(true);
});

test('pages without a language are not counted', () => {
  expect(countedPage('/', '/')).toBeNull();
  expect(countedPage('/name/owner/', '/name/')).toBeNull();
});

test('the owner time must be a plain number, at most 400 days ahead', () => {
  const now = Date.UTC(2030, 0, 1);
  const day = 86_400_000;
  const read = (hash: string) => readOwnerTime(hash, 'until', now);
  expect(read(`#until=${now + 30 * day}`)).toBe(now + 30 * day);
  expect(read('#until=0')).toBe(0);
  for (const bad of [
    '',
    '#until=',
    '#until=soon',
    '#until=-5',
    '#until=1e99',
    `#until=${now + 401 * day}`,
    '#until=https://example.com',
    '#other=5',
  ])
    expect(read(bad), bad).toBeNull();
});
