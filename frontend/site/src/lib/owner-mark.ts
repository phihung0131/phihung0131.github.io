export const OWNER_KEY = 'owner-until';

const MAX_TIME = 400 * 24 * 60 * 60 * 1000;

export function readOwnerTime(hash: string, parameter: string, now: number): number | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get(parameter) ?? '';
  if (!/^\d{1,16}$/.test(value)) return null;
  const until = Number(value);
  return until <= now + MAX_TIME ? until : null;
}
