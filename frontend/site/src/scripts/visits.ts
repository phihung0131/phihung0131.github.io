import type { Visit } from '@portfolio/contract';
import { OWNER_KEY } from '../lib/owner-mark';

const TAB_KEY = 'visited';
const MAX_WAIT = 2000;

const { visits: address, visitPage } = document.body.dataset;

function read(storage: () => Storage, key: string): string | null | undefined {
  try {
    return storage().getItem(key);
  } catch {
    return undefined;
  }
}

function isExcluded(): boolean {
  const { webdriver, doNotTrack } = navigator;
  const { globalPrivacyControl } = navigator as { globalPrivacyControl?: boolean };
  if (webdriver || doNotTrack === '1' || globalPrivacyControl) return true;
  return Number(read(() => localStorage, OWNER_KEY)) > Date.now();
}

function isFirst(): boolean {
  if (read(() => sessionStorage, TAB_KEY) !== null) return false;
  try {
    sessionStorage.setItem(TAB_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

function send(url: string, page: Omit<Visit, 'first'>) {
  if (isExcluded()) return;
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...page, first: isFirst() } satisfies Visit),
    credentials: 'omit',
    keepalive: true,
  }).catch(() => {});
}

if (address && visitPage) {
  const page = JSON.parse(visitPage);
  let isWaiting = false;
  const count = () => {
    if (isWaiting) return;
    isWaiting = true;
    const whenIdle = () => {
      const finish = () => {
        isWaiting = false;
        send(address, page);
      };
      if ('requestIdleCallback' in window) requestIdleCallback(finish, { timeout: MAX_WAIT });
      else setTimeout(finish, 200);
    };
    if (document.visibilityState === 'visible') whenIdle();
    else document.addEventListener('visibilitychange', whenIdle, { once: true });
  };
  count();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) count();
  });
}
