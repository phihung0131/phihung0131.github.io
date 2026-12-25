const KEY = 'return-to';

export function rememberPath() {
  const { pathname, search } = window.location;
  if (pathname !== '/login') sessionStorage.setItem(KEY, pathname + search);
}

export function takeReturnPath(): string | null {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return path && /^\/(?!\/)/.test(path) && path !== '/' ? path : null;
}
