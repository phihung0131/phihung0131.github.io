import { env } from 'cloudflare:workers';
import type { MessageRecord } from '@portfolio/contract';
import { expect, it, vi } from 'vitest';
import { clientKey } from '../src/lib/rate-limit';
import { Admin, call, expectError, newIp, outbound, SITE, type testEnv } from './helpers';

const message = {
  name: 'Visitor',
  email: 'visitor@example.com',
  body: 'Hello, I would like to talk.',
  locale: 'en',
  turnstileToken: 'token',
};
type Options = { headers?: Record<string, string>; env?: Partial<typeof testEnv> };
const send = (body: object, { headers, env }: Options = {}) =>
  call('/api/public/contact', {
    method: 'POST',
    headers: { Origin: SITE, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    env,
  });
const countMessages = () => env.DB.prepare('select count(*) as n from messages').first('n');

it('stores a message that the owner can read, mark and delete', async () => {
  const response = await send(message);
  expect(response.status).toBe(204);
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
  const admin = await Admin.signIn();
  const [stored] = await admin.ok<MessageRecord[]>('GET', '/messages');
  expect(stored).toMatchObject({ name: 'Visitor', read: false });
  const path = `/messages/${stored?.id}`;
  expect(await admin.ok('PUT', path, { read: true })).toMatchObject({ read: true });
  await admin.ok('DELETE', path);
  expect(await countMessages()).toBe(0);
});

it('answers preflight requests from the site only', async () => {
  const preflight = (Origin: string) =>
    call('/api/public/contact', {
      method: 'OPTIONS',
      headers: { Origin, 'Access-Control-Request-Method': 'POST' },
    });
  const allowed = await preflight(SITE);
  expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
  expect(allowed.headers.get('Access-Control-Allow-Credentials')).toBeNull();
  const refused = await preflight('https://evil.test');
  expect(refused.headers.get('Access-Control-Allow-Origin')).toBeNull();
});

it('refuses other origins, bad input and a failed or unconfigured captcha', async () => {
  await expectError(
    await send(message, { headers: { Origin: 'https://evil.test' } }),
    403,
    'forbidden',
  );
  await expectError(await send({ ...message, email: 'nope' }), 400, 'invalid_input');
  await expectError(await send({ ...message, extra: 1 }), 400, 'invalid_input');
  await expectError(await send({ ...message, body: 'x'.repeat(40_000) }), 413, 'too_large');
  await expectError(
    await send(message, { env: { TURNSTILE_SECRET: undefined } }),
    403,
    'captcha_failed',
  );
  outbound.turnstileSuccess = false;
  await expectError(await send(message), 403, 'captcha_failed');
  expect(await countMessages()).toBe(0);
});

it('limits one address, and the total for a day', async () => {
  const headers = { 'CF-Connecting-IP': newIp() };
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) statuses.push((await send(message, { headers })).status);
  expect(statuses).toEqual([204, 204, 204, 204, 204, 429]);

  await env.DB.prepare(
    `insert into messages (id, name, email, body, locale, created_at)
     select value, 'x', 'x', 'x', 'en', ? from json_each(?)`,
  )
    .bind(Date.now(), JSON.stringify(Array.from({ length: 95 }, (_, i) => `id-${i}`)))
    .run();
  await expectError(await send(message), 429, 'rate_limited');
});

it('treats one IPv6 network as one client', () => {
  expect(clientKey('2001:db8:1:2:aaaa::1')).toBe(clientKey('2001:db8:1:2:bbbb::1'));
  expect(clientKey('2001:db8:1:2::1')).not.toBe(clientKey('2001:db8:1:3::1'));
});

it('keeps the message out of the logs when it cannot be stored', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await env.DB.exec(
    "create trigger full before insert on messages begin select raise(abort, 'full'); end",
  );
  const response = await send(message);
  await env.DB.exec('drop trigger full');
  await expectError(response, 500, 'internal');
  const logged = JSON.stringify(log.mock.calls);
  expect(logged).toContain('full');
  for (const value of [message.name, message.email, message.body])
    expect(logged).not.toContain(value);
});
