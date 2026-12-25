import { ERROR_CODES } from '@portfolio/contract';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ApiFailure, api, setSessionLostHandler } from '../src/lib/api';
import { errorMessage } from '../src/lib/errors';
import { t } from '../src/strings';
import { refuse, stubBackend } from './helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  setSessionLostHandler(() => {});
});

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.unreachable(),
    (error: unknown) => error as ApiFailure,
  );

describe('API client', () => {
  it('has its own message for every error code', async () => {
    for (const code of ERROR_CODES) {
      stubBackend(async () => refuse(code === 'unauthorized' ? 401 : 400, code));
      expect(errorMessage(await failureOf(api.pages.list()))).toBe(t.errors[code]);
    }
    expect(new Set(ERROR_CODES.map((code) => t.errors[code])).size).toBe(ERROR_CODES.length);
  });

  it('tells a used-up translation allowance from a failed translation', async () => {
    const request = { from: 'vi', to: 'en', segments: ['a'] } as const;
    const translate = () =>
      api.translate({ ...request, segments: [...request.segments] }, new AbortController().signal);
    stubBackend(async () => refuse(503, 'translation_failed'));
    expect(await failureOf(translate())).toMatchObject({ code: 'translation_quota' });
    stubBackend(async () => refuse(502, 'translation_failed'));
    expect(await failureOf(translate())).toMatchObject({ code: 'translation_failed' });
  });

  it('keeps the details of a refusal', async () => {
    const missing = [{ field: 'title', locale: 'en' }];
    stubBackend(async () => refuse(422, 'translation_missing', { missing }));
    expect(await failureOf(api.pages.publish('x', 1))).toMatchObject({
      code: 'translation_missing',
      missing,
    });
  });

  it('explains a lost connection and an answer that is not JSON', async () => {
    stubBackend(() => Promise.reject(new TypeError('offline')));
    expect(await failureOf(api.pages.list())).toMatchObject({ code: 'network' });
    stubBackend(async () => new Response('<html>', { status: 413 }));
    expect(await failureOf(api.media.list())).toMatchObject({ code: 'too_large' });
  });

  it('reports the end of the session, but not a visitor who never signed in', async () => {
    const lost = vi.fn();
    setSessionLostHandler(lost);
    stubBackend(async () => refuse(401, 'unauthorized'));
    expect(await api.me()).toBeNull();
    expect(lost).not.toHaveBeenCalled();
    await failureOf(api.pages.list());
    expect(lost).toHaveBeenCalledOnce();
  });

  it('sends the CSRF token on writes only, and fetches a new one once if it changed', async () => {
    let token = 'first';
    const spy = stubBackend(async (request) => {
      if (request.url.endsWith('/me')) return Response.json({ email: 'a', csrfToken: token });
      if (request.method === 'GET') return Response.json([]);
      return request.headers.get('X-CSRF-Token') === token
        ? Response.json({ status: 'queued', message: '' })
        : refuse(403, 'forbidden');
    });
    await api.me();
    await api.pages.list();
    expect(spy.mock.lastCall?.[0].headers.has('X-CSRF-Token')).toBe(false);
    token = 'second';
    await expect(api.deploy()).resolves.toMatchObject({ status: 'queued' });
  });

  it('does not repeat a write that is really forbidden', async () => {
    const spy = stubBackend(async (request) =>
      request.url.endsWith('/me')
        ? Response.json({ email: 'a', csrfToken: 'same' })
        : refuse(403, 'forbidden'),
    );
    await api.me();
    spy.mockClear();
    expect(await failureOf(api.deploy())).toMatchObject({ code: 'forbidden' });
    expect(spy.mock.calls.filter(([request]) => request.method === 'POST')).toHaveLength(1);
  });
});
