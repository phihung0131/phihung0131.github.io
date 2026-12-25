type EnvSource = Record<string, string | undefined>;

const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1';

function origin(name: string, value: string): string {
  const url = URL.parse(value);
  if (!url || (url.protocol !== 'https:' && !isLocal(url)))
    throw new Error(`${name} must be an https URL`);
  return url.origin;
}

function basePath(value: string): string {
  const name = value.replace(/^\/+|\/+$/g, '');
  if (!/^[\w.-]*$/.test(name)) throw new Error('BASE_PATH must be "/" or "/name/"');
  return name ? `/${name}/` : '/';
}

/** Settings that may appear in the public site. The build token is deliberately not here. */
export function readEnv(env: EnvSource = process.env) {
  const fixture = env.SITE_FIXTURE === '1';
  return {
    fixture,
    siteUrl: origin('SITE_URL', env.SITE_URL || (fixture ? 'http://localhost:4322' : '')),
    basePath: basePath(env.BASE_PATH ?? '/'),
    apiUrl: env.API_URL ? origin('API_URL', env.API_URL) : null,
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || null,
    analyticsToken: env.ANALYTICS_TOKEN || null,
  };
}
