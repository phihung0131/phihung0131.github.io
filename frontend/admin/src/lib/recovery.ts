const PREFIX = 'unsaved:';

export type Recovery<T> = { version: number; savedAt: string; data: T };

let closed = false;

export function readRecovery<T extends object>(key: string, shape: T): Recovery<T> | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? 'null') as Recovery<T> | null;
    if (!value || typeof value.version !== 'number' || typeof value.data !== 'object') return null;
    const expected = Object.keys(shape).sort().join();
    return Object.keys(value.data).sort().join() === expected ? value : null;
  } catch {
    return null;
  }
}

export function writeRecovery<T>(key: string, version: number, data: T): boolean {
  if (closed) return true;
  try {
    const value: Recovery<T> = { version, savedAt: new Date().toISOString(), data };
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearRecovery(key: string) {
  sessionStorage.removeItem(PREFIX + key);
}

const allKeys = () => Object.keys(sessionStorage).filter((key) => key.startsWith(PREFIX));

export const hasRecovery = () => allKeys().length > 0;

export function closeRecovery() {
  closed = true;
  for (const key of allKeys()) sessionStorage.removeItem(key);
}

export function openRecovery() {
  closed = false;
}
