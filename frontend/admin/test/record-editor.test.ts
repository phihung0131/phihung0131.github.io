import { type EntryData, type EntryRecord, entrySchemas } from '@portfolio/contract';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordEditor } from '../src/editing/use-record-editor';
import { emptyEntry } from '../src/entries/kinds';
import { ApiFailure, api } from '../src/lib/api';
import { readRecovery, writeRecovery } from '../src/lib/recovery';
import { stubBackend, withQueries } from './helpers';

type Group = EntryData<'skillGroup'>;
type Record = EntryRecord<'skillGroup'>;

let requests: ReturnType<typeof stubBackend>;
let record: Record;

beforeEach(async () => {
  requests = stubBackend();
  await api.me();
  const [first] = await api.entries.list('skillGroup');
  if (!first) throw new Error('The mock has no skill group');
  record = first;
  requests.mockClear();
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const open = (initial: Record | null = record, onCreated?: (created: Record) => void) =>
  renderHook(
    ({ source }) =>
      useRecordEditor<Group, Record>({
        kind: 'skillGroup',
        recoveryKey: 'test',
        schema: entrySchemas.skillGroup,
        empty: emptyEntry.skillGroup,
        record: source,
        create: (data) => api.entries.create('skillGroup', data),
        save: (id, body) => api.entries.save('skillGroup', id, body),
        publish: (id, version) => api.entries.publish('skillGroup', id, version),
        unpublish: (id, version) => api.entries.unpublish('skillGroup', id, version),
        reload: async () => (await api.entries.list('skillGroup'))[0] ?? null,
        onRecord: () => {},
        onCreated,
      }),
    { wrapper: withQueries, initialProps: { source: initial } },
  );
const sent = () => requests.mock.calls.map(([r]) => `${r.method} ${r.url.split('/').at(-1)}`);

describe('publishing', () => {
  it('is blocked with the exact list of missing translations, without a request', async () => {
    const { result } = open();
    act(() => result.current.set('name', { vi: 'Mạng', en: '' }));
    await act(() => result.current.publish());
    expect(result.current.showMissing).toBe(true);
    expect(result.current.missing).toEqual([{ field: 'name', locale: 'en' }]);
    expect(sent()).toEqual([]);
  });

  it('names both languages of an empty required field', () => {
    const { result } = open(null);
    expect(result.current.missing).toEqual([
      { field: 'name', locale: 'vi' },
      { field: 'name', locale: 'en' },
    ]);
  });

  it('asks about a stale translation, and publishes after the confirmation', async () => {
    const { result } = open();
    act(() => result.current.set('name', { vi: 'Hạ tầng mạng', en: 'Networking' }));
    await act(() => result.current.publish());
    expect(result.current.askStale).toBe(true);
    expect(result.current.record).toMatchObject({ status: 'modified', staleLocale: 'en' });
    await act(() => result.current.publish({ confirmed: true }));
    expect(result.current.askStale).toBe(false);
    expect(result.current.record).toMatchObject({ status: 'published', staleLocale: null });
  });

  it('publishes at once when both languages changed', async () => {
    const { result } = open();
    act(() => result.current.set('name', { vi: 'Hạ tầng', en: 'Infrastructure' }));
    await act(() => result.current.publish());
    expect(result.current.record?.status).toBe('published');
    expect(result.current.dirty).toBe(false);
  });

  it('gives a new record its address even if publishing it fails', async () => {
    const onCreated = vi.fn();
    const { result } = open(null, onCreated);
    act(() => result.current.set('name', { vi: 'Mạng', en: 'Networking' }));
    vi.spyOn(api.entries, 'publish').mockRejectedValueOnce(new ApiFailure('network', ''));
    await act(() => result.current.publish());
    expect(onCreated).toHaveBeenCalledOnce();
    expect(result.current.record?.status).toBe('draft');
  });
});

describe('saving', () => {
  it('shows invalid input and sends nothing', async () => {
    const { result } = open();
    act(() => result.current.set('name', { vi: 'x'.repeat(200), en: '' }));
    await act(async () => expect(await result.current.save()).toBe(false));
    expect(Object.keys(result.current.errors)).toEqual(['name.vi']);
    expect(sent()).toEqual([]);
  });

  it('keeps the text and overwrites nothing when someone else saved first', async () => {
    const { result } = open();
    const theirs = { ...record.data, skills: ['theirs'] };
    await api.entries.save('skillGroup', record.id, {
      version: record.version,
      data: theirs,
      translationConfirmed: false,
    });
    act(() => result.current.set('skills', ['mine']));
    await act(() => result.current.save());
    expect(result.current.conflict).toBe(true);
    expect(result.current.data.skills).toEqual(['mine']);
    expect((await api.entries.list('skillGroup'))[0]?.data.skills).toEqual(['theirs']);
    await act(() => result.current.reload());
    expect(result.current.data.skills).toEqual(['theirs']);
    expect(result.current.conflict).toBe(false);
  });

  it('keeps text that was typed while the request was running', async () => {
    const { result } = open();
    act(() => result.current.set('skills', ['one']));
    await act(async () => {
      const saving = result.current.save();
      result.current.set('skills', ['one', 'two']);
      await saving;
    });
    expect(result.current.data.skills).toEqual(['one', 'two']);
    expect(result.current.dirty).toBe(true);
    await act(() => result.current.save());
    expect(result.current.conflict).toBe(false);
    expect(result.current.dirty).toBe(false);
  });
});

describe('recovery', () => {
  it('stores unsaved text when the editor closes, and clears it after saving', async () => {
    const first = open();
    act(() => first.result.current.set('skills', ['unsaved']));
    first.unmount();
    const { result } = open();
    expect(result.current.recovered).not.toBeNull();
    expect(result.current.data.skills).toEqual(['unsaved']);
    await act(() => result.current.save());
    expect(readRecovery('test', record.data)).toBeNull();
    expect(result.current.recovered).toBeNull();
  });

  it('causes a conflict, not an overwrite, when the copy is older than the record', async () => {
    const newer = await api.entries.save('skillGroup', record.id, {
      version: record.version,
      data: { ...record.data, skills: ['newer'] },
      translationConfirmed: false,
    });
    writeRecovery('test', record.version, { ...record.data, skills: ['old copy'] });
    const { result } = open(newer);
    await act(() => result.current.save());
    expect(result.current.conflict).toBe(true);
    act(() => result.current.discard());
    expect(result.current.data.skills).toEqual(['newer']);
  });

  it('can be discarded', async () => {
    writeRecovery('test', record.version, { ...record.data, skills: ['copy'] });
    const { result } = open();
    act(() => result.current.discard());
    expect(result.current.data).toEqual(record.data);
    await waitFor(() => expect(readRecovery('test', record.data)).toBeNull());
  });
});

describe('a newer record from elsewhere', () => {
  it('replaces the form when nothing is unsaved', () => {
    const { result, rerender } = open();
    const data = { ...record.data, skills: ['remote'] };
    rerender({ source: { ...record, version: 9, data } });
    expect(result.current.data.skills).toEqual(['remote']);
  });

  it('only updates the version when a page was moved during editing', () => {
    const { result, rerender } = open();
    act(() => result.current.set('skills', ['mine']));
    rerender({ source: { ...record, version: 9, position: 3 } });
    expect(result.current.version).toBe(9);
    expect(result.current.data.skills).toEqual(['mine']);
  });

  it('does not hide a conflict when the content changed as well', () => {
    const { result, rerender } = open();
    act(() => result.current.set('skills', ['mine']));
    rerender({ source: { ...record, version: 9, data: { ...record.data, skills: ['x'] } } });
    expect(result.current.version).toBe(record.version);
  });
});
