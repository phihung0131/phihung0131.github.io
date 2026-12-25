import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearRecovery, writeRecovery } from '../src/lib/recovery';
import { takeReturnPath } from '../src/lib/return-path';
import { forgetMark, markOwner, pageAfterLogout } from '../src/visits/owner-mark';

const me = (days = 7) => ({
  email: 'owner@example.com',
  csrfToken: 'x',
  siteUrl: 'https://site.example/',
  expiresAt: new Date(Date.UTC(2100, 0, days)).toISOString(),
});
const until = Date.parse(me().expiresAt);
const page = 'https://site.example/owner/';

const leave = vi.fn();
const check = vi.fn<(url: URL) => Promise<Response>>();
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  leave.mockReset();
  check.mockReset().mockImplementation(async () => new Response());
  vi.stubGlobal('fetch', check);
  window.history.replaceState(null, '', '/inbox?id=3');
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

it('opens the owner page with the end of the session, and remembers the screen', async () => {
  markOwner(me(), leave);
  await settle();
  expect(String(check.mock.calls[0]?.[0])).toBe(page);
  expect(leave).toHaveBeenCalledExactlyOnceWith(`${page}#until=${until}`);
  expect(takeReturnPath()).toBe('/inbox?id=3');
});

it('does not start again after coming back, but does for a new session', async () => {
  markOwner(me(), leave);
  await settle();
  markOwner(me(), leave);
  await settle();
  expect(leave).toHaveBeenCalledTimes(1);
  expect(check).toHaveBeenCalledTimes(1);
  markOwner(me(8), leave);
  await settle();
  expect(leave).toHaveBeenCalledTimes(2);
});

it.each([
  ['is missing', async () => new Response(null, { status: 404 })],
  ['cannot be reached', () => Promise.reject(new TypeError('Failed to fetch'))],
])('stays when the page %s, and does not check twice in one tab', async (_, answer) => {
  check.mockImplementation(answer);
  markOwner(me(), leave);
  await settle();
  markOwner(me(), leave);
  await settle();
  expect(leave).not.toHaveBeenCalled();
  expect(check).toHaveBeenCalledTimes(1);
  sessionStorage.clear();
  check.mockImplementation(async () => new Response());
  markOwner(me(), leave);
  await settle();
  expect(leave).toHaveBeenCalledTimes(1);
});

it('never leaves unsaved work', async () => {
  writeRecovery('page/1', 1, { title: 'Nháp' });
  markOwner(me(), leave);
  await settle();
  expect(check).not.toHaveBeenCalled();
  clearRecovery('page/1');

  markOwner(me(), leave);
  window.dispatchEvent(new Event('keydown'));
  await settle();
  expect(leave).not.toHaveBeenCalled();
});

it('clears the mark after signing out', async () => {
  markOwner(me(), leave);
  await settle();
  expect(await pageAfterLogout(me())).toBe(`${page}#until=0`);
  forgetMark();
  expect(await pageAfterLogout(me())).toBe('/login');
});

it('goes to the login when the mark cannot be cleared', async () => {
  markOwner(me(), leave);
  await settle();
  check.mockRejectedValue(new DOMException('Timed out', 'TimeoutError'));
  expect(await pageAfterLogout(me())).toBe('/login');
});
