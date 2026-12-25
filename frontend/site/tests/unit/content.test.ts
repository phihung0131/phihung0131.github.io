import type { PublicPage } from '@portfolio/contract';
import { expect, test } from 'vitest';
import { fixtureSource } from '../../fixtures/source';
import { assignBands } from '../../src/lib/bands';
import { contactHref } from '../../src/lib/contact';
import { byPeriod, formatDate, formatDuration, formatPeriod, isExpired } from '../../src/lib/dates';
import { readEnv } from '../../src/lib/env';
import { fitLines, splitName } from '../../src/lib/name';
import { swapLocale, withBase } from '../../src/lib/paths';
import { parseSnapshot } from '../../src/lib/snapshot-schema';
import { jsonForScript, textBlocks } from '../../src/lib/text';
import { contrast, foregroundFor, readableOn, themeCss } from '../../src/lib/theme';
import { buildTree, flattenTree } from '../../src/lib/tree';

const NOW = '2025-12-20T02:00:00.000Z';
const period = (start: string | null, end: string | null, current = false) => ({
  start,
  end,
  current,
});

const page = (id: string, parentId: string | null, position: number) =>
  ({ id, parentId, position, slug: id }) as PublicPage;

test('the tree follows positions, builds paths and leaves out pages with a hidden parent', () => {
  const tree = buildTree([
    page('c', 'a', 1),
    page('a', null, 1),
    page('b', 'a', 0),
    page('d', 'c', 0),
    page('z', null, 0),
    page('secret-child', 'private-parent', 0),
  ]);
  expect(flattenTree(tree).map((node) => node.path.join('/'))).toEqual([
    'z',
    'a',
    'a/b',
    'a/c',
    'a/c/d',
  ]);
  expect(
    flattenTree(tree)
      .at(-1)
      ?.ancestors.map((node) => node.page.id),
  ).toEqual(['a', 'c']);
});

test('periods and durations count both ends', () => {
  expect(formatPeriod(period('2024-09', null, true), 'vi')).toBe('09/2024 – nay');
  expect(formatPeriod(period('2024-09', '2025-01'), 'en')).toBe('Sep 2024 – Jan 2025');
  expect(formatPeriod(period('2024-09', '2024-09'), 'vi')).toBe('09/2024');
  expect(formatPeriod(period(null, null), 'vi')).toBe('');
  expect(formatDuration(period('2024-01', '2024-12'), NOW, 'en')).toBe('1 yr');
  expect(formatDuration(period('2023-04', null, true), NOW, 'vi')).toBe('2 năm 9 tháng');
  expect(formatDuration(period(null, '2024-12'), NOW, 'vi')).toBe('');
});

test('dates use Vietnamese time, and a certificate is valid through its last month', () => {
  expect(formatDate('2025-12-19T18:00:00.000Z', 'en')).toBe('20 December 2025');
  expect(isExpired('2025-12', NOW)).toBe(false);
  expect(isExpired('2025-11', NOW)).toBe(true);
  expect(isExpired(null, NOW)).toBe(false);
});

test('ongoing work comes first and undated items last', () => {
  const items = [period(null, null), period('2020-01', '2021-01'), period('2019-01', null, true)];
  expect(items.toSorted(byPeriod).map((item) => item.start)).toEqual(['2019-01', '2020-01', null]);
});

test('paths work with and without a base', () => {
  expect(withBase('/', 'vi/')).toBe('/vi/');
  expect(withBase('/name/', '/vi/')).toBe('/name/vi/');
  expect(withBase('/name/', '')).toBe('/name');
  expect(swapLocale('/vi/blog/a/b/', '/', 'en')).toBe('/en/blog/a/b/');
  expect(swapLocale('/name/en/', '/name/', 'vi')).toBe('/name/vi/');
});

test('configuration rejects unsafe addresses and never falls back to demo content', () => {
  expect(() => readEnv({})).toThrow('SITE_URL');
  expect(() => readEnv({ SITE_URL: 'http://example.com' })).toThrow('https');
  expect(() => readEnv({ SITE_FIXTURE: '1', BASE_PATH: '/a b/' })).toThrow('BASE_PATH');
  const env = readEnv({ SITE_URL: 'https://example.com/x', BASE_PATH: 'name' });
  expect(env).toMatchObject({ fixture: false, siteUrl: 'https://example.com', basePath: '/name/' });
});

test('the demo snapshot is valid, and errors name fields without showing values', async () => {
  const snapshot = parseSnapshot(await fixtureSource.snapshot());
  expect(snapshot.pages.length).toBeGreaterThan(0);
  const broken = { ...snapshot, generatedAt: 'private text' };
  expect(() => parseSnapshot(broken)).toThrow('generatedAt: invalid_format');
  expect(() => parseSnapshot(broken)).not.toThrow('private text');
});

test('any accent is readable on every surface', () => {
  for (const accent of ['#ffff00', '#000000', '#ffffff', '#1d5f4c', '#ff69b4']) {
    expect(
      contrast(readableOn(accent, ['#e9ebea', '#cbd7d1'], '#000000'), '#cbd7d1'),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(readableOn(accent, ['#0d1112', '#1f2e2b'], '#ffffff'), '#1f2e2b'),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent, foregroundFor(accent))).toBeGreaterThanOrEqual(4.5);
  }
  expect(themeCss('#ffff00', '#000000')).not.toContain('--accent:#ffff00');
});

test('plain text keeps paragraphs and lists', () => {
  expect(textBlocks('One\ntwo\n\n- a\n- b\n\nEnd')).toEqual([
    { type: 'paragraph', text: 'One\ntwo' },
    { type: 'list', items: ['a', 'b'] },
    { type: 'paragraph', text: 'End' },
  ]);
  expect(textBlocks(' \n\n')).toEqual([]);
});

test('JSON cannot close its script element', () => {
  expect(jsonForScript({ a: '</script>' })).not.toContain('</script>');
});

test('contact links', () => {
  expect(contactHref({ type: 'zalo', value: '+84 900 000 000' })).toBe(
    'https://zalo.me/84900000000',
  );
  expect(contactHref({ type: 'phone', value: '+84 900 000 000' })).toBe('tel:+84900000000');
  expect(contactHref({ type: 'email', value: 'a@example.com' })).toBe('mailto:a@example.com');
});

test('long names are split evenly and set in narrower letters', () => {
  expect(splitName('Nguyễn Hoàng Phương Thảo')).toEqual(['Nguyễn Hoàng', 'Phương Thảo']);
  expect(splitName('Khôi')).toEqual(['Khôi']);
  const short = fitLines(['Trần Minh Khôi'], 8);
  const long = fitLines(['Nguyễn Hoàng Phương Thảo'], 8);
  expect(short.stretch).toBeGreaterThan(long.stretch);
});

test('two coloured bands never meet, whatever order the owner chooses', () => {
  expect(assignBands(['about', 'goals', 'project', 'skillGroup', 'award', 'contact'])).toEqual({
    goals: 'slab',
    skillGroup: 'tint',
    contact: 'slab',
  });
  expect(assignBands(['goals', 'skillGroup', 'award'])).toEqual({ skillGroup: 'tint' });
  expect(assignBands(['award', 'skillGroup', 'contact'])).toEqual({ contact: 'slab' });
  expect(assignBands(['about', 'goals'])).toEqual({});
});
