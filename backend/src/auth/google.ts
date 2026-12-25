import { z } from 'zod';
import type { Env } from '../env';
import { randomToken, sha256 } from '../lib/crypto';
import { allowedEmails } from './allowlist';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export type GoogleConfig = { clientId: string; clientSecret: string; redirectUri: string };

export type SignInFlow = { state: string; nonce: string; verifier: string };

const claimsSchema = z.object({
  iss: z.enum(ISSUERS),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  email: z.email(),
  email_verified: z.literal(true),
});

/** Null unless every setting is present, so an unfinished deployment lets nobody in. */
export function googleConfig(env: Env): GoogleConfig | null {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;
  if (!clientId || !clientSecret || !env.ADMIN_ORIGIN || allowedEmails(env).length === 0)
    return null;
  // The redirect URI comes from configuration and never from the Host header.
  const redirectUri = new URL('/api/auth/google/callback', env.ADMIN_ORIGIN).href;
  return { clientId, clientSecret, redirectUri };
}

export const newSignInFlow = (): SignInFlow => ({
  state: randomToken(),
  nonce: randomToken(),
  verifier: randomToken(),
});

export async function authorizeUrl(config: GoogleConfig, flow: SignInFlow): Promise<string> {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: await sha256(flow.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.href;
}

function readClaims(idToken: string): unknown {
  const payload = idToken.split('.')[1] ?? '';
  const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0))));
}

/**
 * Returns the verified email address, or null when anything does not match.
 *
 * The signature is not checked. The token arrives straight from Google's token endpoint over TLS,
 * which OpenID Connect Core 3.1.3.7 accepts in its place. Never pass in a token from a browser.
 */
export async function exchangeCode(
  config: GoogleConfig,
  code: string,
  flow: SignInFlow,
): Promise<string | null> {
  try {
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        code_verifier: flow.verifier,
        grant_type: 'authorization_code',
        redirect_uri: config.redirectUri,
      }),
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const { id_token } = z.object({ id_token: z.string() }).parse(await response.json());
    const claims = claimsSchema.parse(readClaims(id_token));
    const valid =
      claims.aud === config.clientId &&
      claims.nonce === flow.nonce &&
      claims.exp * 1000 > Date.now();
    return valid ? claims.email : null;
  } catch {
    return null;
  }
}
