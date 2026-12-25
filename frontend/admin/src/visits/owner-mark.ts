import { OWNER_PAGE } from '@portfolio/contract';
import type { Me } from '@/lib/api';
import { hasRecovery } from '@/lib/recovery';
import { rememberPath } from '@/lib/return-path';

const MARKED = 'owner-marked-until';
const FAILED = 'owner-check-failed';
const TIMEOUT = 2000;

const ownerPage = (siteUrl: string, until: number) =>
  `${new URL(OWNER_PAGE.path, siteUrl)}#${OWNER_PAGE.parameter}=${until}`;

async function pageExists(siteUrl: string): Promise<boolean> {
  try {
    const response = await fetch(new URL(OWNER_PAGE.path, siteUrl), {
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const replacePage = (url: string) => window.location.replace(url);

export function markOwner(me: Me, leave = replacePage): () => void {
  const until = Date.parse(me.expiresAt);
  const isDone =
    !(until > Date.now()) ||
    localStorage.getItem(MARKED) === String(until) ||
    sessionStorage.getItem(FAILED) === String(until);
  if (isDone || hasRecovery()) return () => {};

  const work = new AbortController();
  const stop = () => work.abort();
  for (const type of ['pointerdown', 'keydown', 'click', 'input', 'drop'])
    window.addEventListener(type, stop, { capture: true, signal: work.signal });

  void pageExists(me.siteUrl).then((exists) => {
    if (work.signal.aborted) return;
    stop();
    if (!exists) {
      sessionStorage.setItem(FAILED, String(until));
      return;
    }
    localStorage.setItem(MARKED, String(until));
    rememberPath();
    leave(ownerPage(me.siteUrl, until));
  });
  return stop;
}

export async function pageAfterLogout(me: Me | null | undefined): Promise<string> {
  const isMarked = localStorage.getItem(MARKED) !== null;
  return me && isMarked && (await pageExists(me.siteUrl)) ? ownerPage(me.siteUrl, 0) : '/login';
}

export function forgetMark() {
  localStorage.removeItem(MARKED);
}
