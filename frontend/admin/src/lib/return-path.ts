/** Google always sends the browser back to `/`. This remembers the screen it left from. */
const KEY = 'return-to';

export function rememberPath() {
  const { pathname } = window.location;
  if (pathname !== '/login') sessionStorage.setItem(KEY, pathname);
}

export function takeReturnPath(): string | null {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  // Only a path inside this app: `//example.com` would lead elsewhere.
  return path && /^\/(?!\/)/.test(path) && path !== '/' ? path : null;
}
