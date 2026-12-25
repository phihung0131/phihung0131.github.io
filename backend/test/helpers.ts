import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import {
  type AuditRecord,
  EMPTY_DOC,
  type EntryRecord,
  type MediaRecord,
  type PageData,
  type PageRecord,
  type SiteSnapshot,
} from '@portfolio/contract';
import { expect } from 'vitest';
import type { Env } from '../src/env';
import worker from '../src/index';

export const ADMIN = 'https://admin.test';
export const SITE = 'https://site.test';
export const OWNER = 'owner@example.com';
export const BUILD_TOKEN = 'test-build-token-that-is-long-enough';

export const testEnv: Env = {
  ...env,
  ADMIN_ORIGIN: ADMIN,
  SITE_ORIGIN: SITE,
  ADMIN_EMAILS: ` ${OWNER.toUpperCase()} , second@example.com`,
  GOOGLE_CLIENT_ID: 'client-id',
  GOOGLE_CLIENT_SECRET: 'client-secret',
  BUILD_TOKEN,
  TURNSTILE_SECRET: 'turnstile-secret',
  GITHUB_TOKEN: 'github-token',
  GITHUB_REPO: 'example/portfolio',
  GITHUB_WORKFLOW: 'deploy-site.yml',
  DEV_LOGIN: undefined,
  AI: undefined,
  TRANSLATE_MODEL: 'test-model',
};

/** Stands in for Google, Turnstile and GitHub. */
export const outbound = {
  claims: {} as Record<string, unknown>,
  turnstileSuccess: true,
  githubStatus: 200,
  deploys: 0,
  tokenRequest: null as URLSearchParams | null,
  reset() {
    this.claims = {};
    this.turnstileSuccess = true;
    this.githubStatus = 200;
    this.deploys = 0;
    this.tokenRequest = null;
  },
  handle: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const { hostname } = new URL(input instanceof Request ? input.url : input);
    if (hostname === 'oauth2.googleapis.com') {
      outbound.tokenRequest = init?.body as URLSearchParams;
      const payload = btoa(JSON.stringify(outbound.claims));
      return Response.json({ id_token: `header.${payload}.signature` });
    }
    if (hostname === 'challenges.cloudflare.com')
      return Response.json({ success: outbound.turnstileSuccess });
    if (hostname === 'api.github.com') {
      outbound.deploys++;
      return new Response(null, { status: outbound.githubStatus });
    }
    throw new Error(`Unexpected request to ${hostname}`);
  },
};

let nextIp = 0;
/** A new address for each test client, so that tests do not share rate limits. */
export const newIp = () => `10.0.${nextIp >> 8}.${nextIp++ & 255}`;

type CallOptions = RequestInit & { env?: Partial<Env>; origin?: string };

export async function call(path: string, options: CallOptions = {}): Promise<Response> {
  const { env: overrides, origin = ADMIN, ...init } = options;
  const headers = new Headers(init.headers);
  if (!headers.has('CF-Connecting-IP')) headers.set('CF-Connecting-IP', newIp());
  const request = new Request(origin + path, { redirect: 'manual', ...init, headers });
  const ctx = createExecutionContext();
  const response = await worker.fetch(request, { ...testEnv, ...overrides }, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

export const cookieFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');

/** Runs the Google flow. `claims` override what a correct ID token would hold. */
export async function googleSignIn(claims: Record<string, unknown> = {}): Promise<Response> {
  const start = await call('/api/auth/google/start');
  const location = new URL(start.headers.get('Location') ?? '');
  outbound.claims = {
    iss: 'https://accounts.google.com',
    aud: 'client-id',
    exp: Date.now() / 1000 + 3600,
    nonce: location.searchParams.get('nonce'),
    email: OWNER,
    email_verified: true,
    ...claims,
  };
  const state = location.searchParams.get('state');
  return call(`/api/auth/google/callback?code=code&state=${state}`, {
    headers: { Cookie: cookieFrom(start) },
  });
}

export class Admin {
  private constructor(
    readonly cookie: string,
    readonly csrf: string,
  ) {}

  static async signIn(): Promise<Admin> {
    const response = await googleSignIn();
    const cookie = cookieFrom(response);
    const me = await call('/api/auth/me', { headers: { Cookie: cookie } });
    const { csrfToken } = await me.json<{ csrfToken: string }>();
    return new Admin(cookie, csrfToken);
  }

  request(method: string, path: string, body?: unknown, env?: Partial<Env>): Promise<Response> {
    const headers = new Headers({ Cookie: this.cookie, Origin: ADMIN, 'X-CSRF-Token': this.csrf });
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json');
    return call(`/api/admin${path}`, {
      method,
      headers,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
      env,
    });
  }

  /** Sends a request that must succeed. */
  async ok<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await this.request(method, path, body);
    const text = await response.text();
    expect(response.status, text).toBeLessThan(300);
    return (text ? JSON.parse(text) : null) as T;
  }

  async publish(path: string, version: number) {
    const result = await this.ok<{ record: PageRecord & EntryRecord }>('POST', `${path}/publish`, {
      version,
    });
    return result.record;
  }

  /** Creates a page that is public and published. */
  async publicPage(slug: string, parentId: string | null = null, changes: Partial<PageData> = {}) {
    const page = await this.ok<PageRecord>('POST', '/pages', {
      parentId,
      slug,
      data: pageData(slug, changes),
    });
    await this.ok('PUT', `/pages/${page.id}/visibility`, { visibility: 'public', version: 1 });
    return this.publish(`/pages/${page.id}`, 2);
  }

  upload(bytes: Uint8Array<ArrayBuffer>, name = 'file.png', type = 'image/png') {
    const form = new FormData();
    form.set('file', new File([bytes], name, { type }));
    return this.request('POST', '/media', form);
  }

  async image(): Promise<MediaRecord> {
    const response = await this.upload(png());
    expect(response.status).toBe(200);
    return response.json();
  }

  audit = () => this.ok<AuditRecord[]>('GET', '/audit');
}

export async function snapshot(): Promise<SiteSnapshot> {
  const response = await call('/api/build/snapshot', {
    headers: { Authorization: `Bearer ${BUILD_TOKEN}` },
  });
  expect(response.status).toBe(200);
  return response.json();
}

export async function expectError(response: Response, status: number, code: string) {
  const body = await response.json();
  expect(body).toMatchObject({ error: { code } });
  expect(response.status).toBe(status);
  return body as { error: { missing?: unknown; issues?: unknown } };
}

const both = (text: string) => ({ vi: text, en: text });

export const pageData = (title: string, changes: Partial<PageData> = {}): PageData => ({
  title: both(title),
  excerpt: both(''),
  body: { vi: EMPTY_DOC, en: EMPTY_DOC },
  icon: '',
  tags: [],
  coverId: null,
  ...changes,
});

export const projectData = (slug: string, changes: object = {}) => ({
  slug,
  name: both(slug),
  summary: both('Summary'),
  problem: both(''),
  role: both(''),
  result: both(''),
  start: null,
  end: null,
  current: false,
  tags: [],
  featured: false,
  repoUrl: null,
  demoUrl: null,
  coverId: null,
  galleryIds: [],
  ...changes,
});

export const skillData = (vi: string, en: string) => ({ name: { vi, en }, skills: ['Linux'] });

const text = (value: string) => new TextEncoder().encode(value);

export function pngChunk(type: string, data: Uint8Array): number[] {
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, data.length);
  return [...length, ...text(type), ...data, 0, 0, 0, 0];
}

/** Structurally valid, which is all the server checks. */
export function png(extraChunks: number[] = []): Uint8Array<ArrayBuffer> {
  const header = Uint8Array.of(0, 0, 0, 2, 0, 0, 0, 3, 8, 6, 0, 0, 0);
  return Uint8Array.from([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...pngChunk('IHDR', header),
    ...extraChunks,
    ...pngChunk('IDAT', Uint8Array.of(1, 2, 3)),
    ...pngChunk('IEND', new Uint8Array()),
  ]);
}
