export interface Env {
  DB: D1Database;
  MEDIA: KVNamespace;
  ASSETS: Fetcher;
  AUTH_LIMITER: RateLimit;
  CONTACT_LIMITER: RateLimit;
  TRANSLATE_LIMITER: RateLimit;
  VISIT_LIMITER: RateLimit;
  AI?: {
    run(model: string, input: object, options?: { signal?: AbortSignal }): Promise<unknown>;
  };
  TRANSLATE_MODEL: string;
  ADMIN_ORIGIN: string;
  SITE_ORIGIN: string;
  GITHUB_REPO: string;
  GITHUB_WORKFLOW: string;
  ADMIN_EMAILS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TURNSTILE_SECRET?: string;
  BUILD_TOKEN?: string;
  GITHUB_TOKEN?: string;
  DEV_LOGIN?: string;
}

export type Session = { id: string; email: string; csrfToken: string; expiresAt: number };
export type AppEnv = { Bindings: Env; Variables: { session: Session } };

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

export function isLocalOrigin(origin: string): boolean {
  const url = URL.parse(origin);
  return url?.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname);
}

export function isLocalRequest(env: Env, requestUrl: string): boolean {
  return isLocalOrigin(env.ADMIN_ORIGIN) && isLocalOrigin(new URL(requestUrl).origin);
}
