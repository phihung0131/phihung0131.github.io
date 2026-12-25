import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearRecovery,
  closeRecovery,
  hasRecovery,
  openRecovery,
  readRecovery,
  writeRecovery,
} from '../src/lib/recovery';
import { takeReturnPath } from '../src/lib/return-path';

const shape = { title: '' };

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  openRecovery();
});

describe('recovery copy', () => {
  it('returns what was typed, with the version it was based on', () => {
    writeRecovery('page/1', 4, { title: 'Nháp' });
    expect(readRecovery('page/1', shape)).toMatchObject({ version: 4, data: { title: 'Nháp' } });
    clearRecovery('page/1');
    expect(readRecovery('page/1', shape)).toBeNull();
  });

  it('ignores a copy that is broken or has other fields', () => {
    sessionStorage.setItem('unsaved:a', '{');
    writeRecovery('b', 1, { name: 'x' });
    expect(readRecovery('a', shape)).toBeNull();
    expect(readRecovery('b', shape)).toBeNull();
  });

  it('removes all copies on logout and accepts no more until the next login', () => {
    sessionStorage.setItem('other', 'stays');
    writeRecovery('a', 1, shape);
    writeRecovery('b', 1, shape);
    closeRecovery();
    writeRecovery('a', 1, shape);
    expect(hasRecovery()).toBe(false);
    expect(sessionStorage.getItem('other')).toBe('stays');
  });

  it('reports full storage instead of failing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(writeRecovery('a', 1, shape)).toBe(false);
  });
});

describe('return path', () => {
  it('accepts only a path of this app', () => {
    for (const [stored, expected] of [
      ['/pages/1', '/pages/1'],
      ['//example.com', null],
      ['https://example.com', null],
      ['/', null],
    ] as const) {
      sessionStorage.setItem('return-to', stored);
      expect(takeReturnPath()).toBe(expected);
    }
  });
});
