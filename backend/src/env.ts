export interface Env {
  DB: D1Database;
  MEDIA: KVNamespace;
  ASSETS: Fetcher;
  AUTH_LIMITER: RateLimit;
  CONTACT_LIMITER: RateLimit;
  TRANSLATE_LIMITER: RateLimit;
  /** Workers AI. Missing in local work and tests, where translation answers with an error. */
  AI?: {
    run(model: string, input: object, options?: { signal?: AbortSignal }): Promise<unknown>;
  };
  /** A model that answers in the chat completions format and supports a JSON schema. */
  TRANSLATE_MODEL: string;
  ADMIN_ORIGIN: string;
  SITE_ORIGIN: string;
  GITHUB_REPO: string;
  GITHUB_WORKFLOW: string;
  /** Secrets can be missing in a new deployment. Every use must fail closed. */
  ADMIN_EMAILS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TURNSTILE_SECRET?: string;
  BUILD_TOKEN?: string;
  GITHUB_TOKEN?: string;
  DEV_LOGIN?: string;
}

export type Session = { id: string; email: string; csrfToken: string };
export type AppEnv = { Bindings: Env; Variables: { session: Session } };

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

export function isLocalOrigin(origin: string): boolean {
  const url = URL.parse(origin);
  return url?.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname);
}

/**
 * The request host comes from the client, so it is never enough alone.
 * ADMIN_ORIGIN is deployment configuration and is an https URL in production.
 */
export function isLocalRequest(env: Env, requestUrl: string): boolean {
  return isLocalOrigin(env.ADMIN_ORIGIN) && isLocalOrigin(new URL(requestUrl).origin);
}
