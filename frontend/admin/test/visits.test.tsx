import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { t } from '@/strings';
import { niceMax } from '@/visits/scale';
import { VisitsSection } from '@/visits/section';
import { seedVisits } from '../mock/seed';
import { refuse, stubBackend, withQueries } from './helpers';

const me = { email: 'a', csrfToken: 'x', siteUrl: 'https://site.example/', expiresAt: '' };
const show = (visits: () => Response) => {
  stubBackend(async ({ url }) => (url.endsWith('/me') ? Response.json(me) : visits()));
  render(<VisitsSection />, { wrapper: withQueries });
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('rounds the top of the scale up', () => {
  expect([0, 5, 6, 12, 31, 91, 730].map(niceMax)).toEqual([5, 5, 6, 20, 40, 100, 800]);
});

it('reads out each day by keyboard and links pages to the site', async () => {
  show(() => Response.json(seedVisits()));
  const chart = await screen.findByRole('slider');
  const today = chart.getAttribute('aria-valuetext');
  fireEvent.keyDown(chart, { key: 'ArrowLeft' });
  expect(chart.getAttribute('aria-valuenow')).toBe('29');
  expect(chart.getAttribute('aria-valuetext')).not.toBe(today);
  expect(screen.getAllByRole('row')).toHaveLength(31);
  const hrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));
  await waitFor(() =>
    expect(hrefs()).toEqual([
      'https://site.example/vi/',
      'https://site.example/vi/blog/ghi-chu/mang/vlan/',
      'https://site.example/vi/projects/kestrel/',
    ]),
  );
});

it('explains a counter that has not counted yet', async () => {
  const none = { visits: 0, views: 0 };
  const days = seedVisits().days.map(({ date }) => ({ date, ...none }));
  show(() =>
    Response.json({
      today: none,
      last7Days: none,
      last30Days: none,
      total: none,
      days,
      topPages: [],
    }),
  );
  expect(await screen.findByText(t.visits.empty)).toBeTruthy();
  expect(screen.queryByRole('slider')).toBeNull();
});

it('keeps a failure inside the section', async () => {
  show(() => refuse(500, 'internal'));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: t.common.retry })).toBeTruthy();
});
