import {
  type DocNode,
  docSchema,
  EMPTY_DOC,
  type Locale,
  TRANSLATE_LIMITS,
  type TranslateRequest,
  translateSchema,
} from '@portfolio/contract';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../mock/api';
import { useRecordEditor } from '../src/editing/use-record-editor';
import { api } from '../src/lib/api';
import { translateDoc } from '../src/translate/doc';
import { moveNotes, placeOf, remember } from '../src/translate/memory';
import { isCorrection, planTranslation, translateFields } from '../src/translate/plan';
import { translateText } from '../src/translate/text';
import { createTranslator } from '../src/translate/translator';
import { useTranslation } from '../src/translate/use-translation';
import { refuse, stubBackend, withQueries } from './helpers';

const text = (value: string, ...marks: NonNullable<DocNode['marks']>): DocNode => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 && { marks }),
});
const node = (type: DocNode['type'], content: DocNode[], attrs?: DocNode['attrs']): DocNode => ({
  type,
  ...(attrs && { attrs }),
  content,
});
const p = (...content: DocNode[]) => node('paragraph', content);
const doc = (...content: DocNode[]) => node('doc', content);
const link = { type: 'link', attrs: { href: 'https://example.com/a' } } as const;
const span = { colspan: 1, rowspan: 1 };
const mediaId = '6f3f1f0e-2f43-4c12-9f0a-1c8b1f0c2a11';

/** Upper case stands for a translation, and it leaves the numbered tags alone. */
const upper = vi.fn(async (segment: string) => segment.toUpperCase());

beforeEach(() => {
  upper.mockClear();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('document translation', () => {
  it('changes words only, in every kind of block', async () => {
    const source = doc(
      node('heading', [text('mạng')], { level: 2 }),
      p(
        text('chạy '),
        text('lệnh', { type: 'bold' }, { type: 'italic' }),
        text(' này', { type: 'bold' }),
        { type: 'hardBreak' },
        text('ls -la', { type: 'code' }),
        text(' hoặc '),
        text('xem', link, { type: 'underline' }),
      ),
      node('codeBlock', [text('echo giữ')], { language: 'bash' }),
      node('taskList', [node('taskItem', [p(text('việc'))], { checked: true })]),
      node('table', [
        node('tableRow', [node('tableHeader', [p(text('cột'))], span)]),
        node('tableRow', [node('tableCell', [p(text('10.0.0.1'))], span)]),
      ]),
      { type: 'image', attrs: { mediaId, alt: 'sơ đồ', caption: 'hình' } },
      { type: 'horizontalRule' },
      { type: 'paragraph' },
    );
    const result = await translateDoc(source, upper);
    expect(docSchema.safeParse(result).success).toBe(true);
    expect(result).toEqual(
      doc(
        node('heading', [text('MẠNG')], { level: 2 }),
        p(
          text('CHẠY '),
          text('LỆNH', { type: 'bold' }, { type: 'italic' }),
          text(' NÀY', { type: 'bold' }),
          { type: 'hardBreak' },
          text('ls -la', { type: 'code' }),
          text(' HOẶC '),
          text('XEM', link, { type: 'underline' }),
        ),
        node('codeBlock', [text('echo giữ')], { language: 'bash' }),
        node('taskList', [node('taskItem', [p(text('VIỆC'))], { checked: true })]),
        node('table', [
          node('tableRow', [node('tableHeader', [p(text('CỘT'))], span)]),
          node('tableRow', [node('tableCell', [p(text('10.0.0.1'))], span)]),
        ]),
        { type: 'image', attrs: { mediaId, alt: 'SƠ ĐỒ', caption: 'HÌNH' } },
        { type: 'horizontalRule' },
        { type: 'paragraph' },
      ),
    );
    expect(upper).toHaveBeenCalledWith(
      'chạy <2>lệnh</2><3> này</3><4></4><5>ls -la</5> hoặc <7>xem</7>',
    );
    expect(upper.mock.calls.flat().join()).not.toMatch(/echo|10\.0|example\.com|6f3f/);
  });

  it('follows words that change their order', async () => {
    const source = p(text('red', { type: 'bold' }), text(' '), text('car', link));
    const result = await translateDoc(source, async () => '<3>xe</3> <1>đỏ</1>');
    expect(result).toEqual(p(text('xe', link), text(' '), text('đỏ', { type: 'bold' })));
  });

  it.each(['mất thẻ', '<2>a</2> <2>b</2>', '<2></2>', '<2>a', '<9>a</9><2>b</2>'])(
    'keeps the marks when the reply damages the tags: %s',
    async (reply) => {
      const source = p(text('xem '), text('trang', link));
      const result = await translateDoc(source, async (s) => (s.includes('<') ? reply : `${s}!`));
      expect(result).toEqual(p(text('xem! '), text('trang!', link)));
    },
  );

  it('keeps text that looks like a tag', async () => {
    const source = p(text('viết <1>đậm</1> nhé'));
    const result = await translateDoc(source, upper);
    expect(result.content?.map((item) => item.text).join('')).toBe('VIẾT <1>ĐẬM</1> NHÉ');
  });

  it('keeps line breaks and list markers of plain text', async () => {
    expect(await translateText('một\n\n- hai\n- ba', upper)).toBe('MỘT\n\n- HAI\n- BA');
  });
});

describe('requests', () => {
  const translator = (send: (request: TranslateRequest) => Promise<{ segments: string[] }>) =>
    createTranslator('vi', 'en', {
      send,
      signal: new AbortController().signal,
      onProgress: () => {},
    });

  it('stay within the limits and keep the order', async () => {
    const send = vi.fn(async (request: TranslateRequest) => {
      expect(translateSchema.safeParse(request).success).toBe(true);
      return { segments: request.segments.map((s) => s.toUpperCase()) };
    });
    const translate = translator(send);
    const words = Array.from({ length: 95 }, (_, i) => `đoạn ${i} ${'x'.repeat(i > 80 ? 900 : 5)}`);
    const long = 'Một câu dài. '.repeat(1200);
    const result = await Promise.all([...words, long].map((s) => translateText(s, translate)));
    expect(result).toEqual([...words, long].map((s) => s.toUpperCase()));
    expect(send.mock.calls.length).toBeGreaterThan(3);
    for (const [{ segments }] of send.mock.calls)
      expect(segments.length).toBeLessThanOrEqual(TRANSLATE_LIMITS.segments);
  });

  it('stop at the first failure', async () => {
    const send = vi.fn().mockRejectedValue(new Error('down'));
    const all = Array.from({ length: 100 }, () => translateText('chữ', translator(send)));
    await expect(Promise.all(all)).rejects.toThrow('down');
    const one = translator(send);
    send.mockClear();
    const results = await Promise.allSettled(Array.from({ length: 100 }, () => one('chữ')));
    expect(results.every(({ status }) => status === 'rejected')).toBe(true);
    expect(send).toHaveBeenCalledOnce();
  });
});

describe('what needs a translation', () => {
  const both = { en: upper, vi: upper };
  const plan = (data: object, record: Parameters<typeof planTranslation>[1]) =>
    planTranslation('award/1', data, record, 'vi');
  const saved = (staleLocale: Locale | null = null) => ({
    data: { title: { vi: 'cũ', en: 'old' } },
    staleLocale,
  });

  it('fills the empty side, whichever it is', () => {
    expect(plan({ title: { vi: 'a', en: '' }, tags: [] }, null)).toEqual([
      { field: 'title', to: 'en', replaces: false },
    ]);
    expect(plan({ body: { vi: EMPTY_DOC, en: doc(p(text('a'))) } }, null)).toEqual([
      { field: 'body', to: 'vi', replaces: false },
    ]);
  });

  it('asks before it replaces text written by hand', () => {
    const task = { field: 'title', to: 'en', replaces: true };
    expect(plan({ title: { vi: 'mới', en: 'old' } }, saved())).toEqual([task]);
    expect(plan(saved('en').data, saved('en'))).toEqual([task]);
  });

  it('leaves alone what the author changed or removed in both languages', () => {
    expect(plan({ title: { vi: 'mới', en: 'new' } }, saved())).toEqual([]);
    expect(plan({ title: { vi: 'mới', en: 'new' } }, saved('en'))).toEqual([]);
    expect(plan({ title: { vi: 'cũ', en: 'new' } }, saved('en'))).toEqual([]);
    expect(plan({ title: { vi: 'cũ', en: '' } }, saved())).toEqual([]);
    expect(plan(saved().data, saved())).toEqual([]);
  });

  it('takes a change in the other language for a correction', () => {
    const data = { title: { vi: 'cũ', en: 'new' } };
    expect(planTranslation('award/1', data, saved(), 'vi')).toEqual([]);
    expect(planTranslation('award/1', data, saved(), 'en')).toEqual([
      { field: 'title', to: 'vi', replaces: true },
    ]);
    expect(isCorrection(data, saved(), 'vi')).toBe(true);
    expect(isCorrection(data, saved(), 'en')).toBe(false);
    expect(isCorrection(data, saved('vi'), 'vi')).toBe(false);
    expect(isCorrection(saved().data, saved(), 'vi')).toBe(false);
  });

  it('never replaces the language the author writes in without a question', () => {
    remember(placeOf('award/1', 'title', 'vi'), 'Kubernetes', 'Kubernetes');
    remember(placeOf('award/1', 'title', 'en'), 'Kubernetes', 'Kubernetes');
    const record = { data: { title: { vi: 'Kubernetes', en: 'Kubernetes' } }, staleLocale: null };
    expect(plan({ title: { vi: 'Kubernetes', en: 'Kubernetes basics' } }, record)).toEqual([]);
  });

  it('does not take text for its own because it was a translation somewhere else', () => {
    remember(placeOf('award/2', 'title', 'en'), 'Lập trình viên', 'Developer');
    remember(placeOf('award/1', 'issuer', 'en'), 'Lập trình viên', 'Developer');
    const record = { data: { title: { vi: 'Kỹ sư', en: 'Developer' } }, staleLocale: null };
    expect(plan(record.data, record)).toEqual([]);
    const task = { field: 'title', to: 'en', replaces: true };
    expect(plan({ title: { vi: 'Kỹ sư mới', en: 'Developer' } }, record)).toEqual([task]);
  });

  it('still knows its text after a new record got its id', () => {
    remember(placeOf('award/new', 'title', 'en'), 'cũ', 'old');
    moveNotes('award/new', 'award/1');
    const task = { field: 'title', to: 'en', replaces: false };
    expect(plan({ title: { vi: 'mới', en: 'old' } }, saved())).toEqual([task]);
  });

  it('keeps what was added to the source while the translation was running', async () => {
    const data = { title: { vi: 'một', en: '' }, tags: ['a'] };
    const change = await translateFields('award/1', data, plan(data, null), both);
    expect(change({ title: { vi: 'một, hai', en: '' }, tags: ['b'] })).toEqual({
      title: { vi: 'một, hai', en: 'MỘT' },
      tags: ['b'],
    });
  });

  it('recognises its own text, until the author corrects it', async () => {
    const first = { title: { vi: 'một', en: '' } };
    const done = (await translateFields('award/1', first, plan(first, null), both))(first);
    expect(done).toEqual({ title: { vi: 'một', en: 'MỘT' } });
    const record = { data: done, staleLocale: null };
    expect(plan(done, record)).toEqual([]);
    const planTitle = (title: object) => plan({ title }, record);
    expect(planTitle({ vi: 'hai', en: 'MỘT' })).toEqual([
      { field: 'title', to: 'en', replaces: false },
    ]);
    expect(planTitle({ vi: 'hai', en: 'mine' })).toEqual([]);
    const corrected = { data: { title: { vi: 'một', en: 'mine' } }, staleLocale: null };
    expect(plan({ title: { vi: 'hai', en: 'mine' } }, corrected)[0]?.replaces).toBe(true);
  });
});

describe('translate and publish', () => {
  const open = async (failing = false) => {
    const backend = createMockApi();
    stubBackend((request) =>
      failing && request.url.endsWith('/translate')
        ? Promise.resolve(refuse(502, 'translation_failed'))
        : backend(request),
    );
    await api.me();
    const { schema, empty } = await import('@portfolio/contract').then(({ entrySchemas }) => ({
      schema: entrySchemas.skillGroup,
      empty: { name: { vi: '', en: '' }, skills: [] as string[] },
    }));
    const hook = renderHook(
      () => {
        const editor = useRecordEditor({
          kind: 'skillGroup',
          recoveryKey: 'test',
          schema,
          empty,
          record: null,
          create: (data) => api.entries.create('skillGroup', data),
          save: (id, body) => api.entries.save('skillGroup', id, body),
          publish: (id, version) => api.entries.publish('skillGroup', id, version),
          unpublish: (id, version) => api.entries.unpublish('skillGroup', id, version),
          reload: async () => null,
          onRecord: () => {},
        });
        return { editor, translation: useTranslation(editor, {}) };
      },
      { wrapper: withQueries },
    );
    act(() => hook.result.current.editor.set('name', { vi: 'Mạng', en: '' }));
    return hook.result;
  };
  const start = (result: Awaited<ReturnType<typeof open>>, goal: 'publish' | 'preview') =>
    act(async () => {
      result.current.translation.start(goal);
      await vi.waitUntil(() => !result.current.editor.busy, { interval: 20 });
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

  it('saves and publishes in one go', async () => {
    const result = await open();
    await start(result, 'publish');
    expect(result.current.editor.record).toMatchObject({
      status: 'published',
      staleLocale: null,
      data: { name: { vi: 'Mạng', en: '[en] Mạng' } },
    });
    expect(result.current.translation.needed).toBe(false);
  });

  it('translates nothing while a required field is empty in both languages', async () => {
    const result = await open(true);
    act(() => result.current.editor.set('name', { vi: '', en: '' }));
    await start(result, 'publish');
    expect(result.current.editor).toMatchObject({ record: null, showMissing: true });
  });

  it('does not publish when the text changed while it was translated', async () => {
    const result = await open();
    await act(async () => {
      result.current.translation.start('publish');
      result.current.editor.set('name', { vi: 'Mạng và máy chủ', en: '' });
      await vi.waitUntil(() => result.current.editor.data.name.en !== '', { interval: 20 });
    });
    expect(result.current.editor).toMatchObject({ record: null, dirty: true });
    expect(result.current.editor.data.name.vi).toBe('Mạng và máy chủ');
    expect(result.current.translation.needed).toBe(true);
  });

  it('leaves an unsaved draft when the author wants to read it first', async () => {
    const result = await open();
    await start(result, 'preview');
    expect(result.current.editor).toMatchObject({ record: null, dirty: true, locale: 'en' });
    expect(result.current.editor.data.name.en).toBe('[en] Mạng');
  });

  it('changes nothing when the translation fails', async () => {
    const result = await open(true);
    await start(result, 'publish');
    expect(result.current.editor).toMatchObject({ record: null, dirty: true, busy: false });
    expect(result.current.editor.data.name).toEqual({ vi: 'Mạng', en: '' });
  });
});
