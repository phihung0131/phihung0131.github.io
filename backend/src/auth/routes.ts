import { type Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { recordAudit, recordDeniedSignIn } from '../audit';
import { connect } from '../db/client';
import { type AppEnv, isLocalRequest } from '../env';
import { secretsMatch } from '../lib/crypto';
import { notFound, unauthorized } from '../lib/errors';
import { enforceRateLimit } from '../lib/rate-limit';
import { allowedEmails, isAllowedEmail } from './allowlist';
import { authorizeUrl, exchangeCode, googleConfig, newSignInFlow, type SignInFlow } from './google';
import { requireAdmin } from './guards';
import { clearSessionCookie, findSession, revokeSession, startSession } from './sessions';

const FLOW_SECONDS = 600;

/** Lax, because the browser must send it when Google redirects back. */
function flowCookie(c: Context<AppEnv>) {
  const secure = !isLocalRequest(c.env, c.req.url);
  return {
    name: secure ? '__Host-sign-in' : 'sign-in',
    options: { httpOnly: true, secure, sameSite: 'Lax', path: '/' } as const,
  };
}

/** Each flow works once, whatever its result. */
function takeFlow(c: Context<AppEnv>): SignInFlow | null {
  const { name, options } = flowCookie(c);
  const [state, nonce, verifier] = getCookie(c, name)?.split('.') ?? [];
  deleteCookie(c, name, options);
  return state && nonce && verifier ? { state, nonce, verifier } : null;
}

export const authRoutes = new Hono<AppEnv>()
  .get('/google/start', async (c) => {
    await enforceRateLimit(c, c.env.AUTH_LIMITER);
    const config = googleConfig(c.env);
    if (!config) return c.redirect('/login?error=not_configured');
    const flow = newSignInFlow();
    const { name, options } = flowCookie(c);
    setCookie(c, name, `${flow.state}.${flow.nonce}.${flow.verifier}`, {
      ...options,
      maxAge: FLOW_SECONDS,
    });
    return c.redirect(await authorizeUrl(config, flow));
  })
  .get('/google/callback', async (c) => {
    await enforceRateLimit(c, c.env.AUTH_LIMITER);
    const denied = '/login?error=denied';
    const config = googleConfig(c.env);
    const flow = takeFlow(c);
    const code = c.req.query('code');
    const state = c.req.query('state') ?? '';
    if (!config || !flow || !code || !(await secretsMatch(state, flow.state)))
      return c.redirect(denied);
    const email = await exchangeCode(config, code, flow);
    if (!email) return c.redirect(denied);
    // Only addresses that Google verified are recorded, so junk requests write nothing.
    const db = connect(c.env.DB);
    if (!isAllowedEmail(c.env, email)) {
      await recordDeniedSignIn(db, email);
      return c.redirect(denied);
    }
    await startSession(c, email.toLowerCase());
    await recordAudit(db, 'auth.sign_in', email);
    return c.redirect('/');
  })
  .get('/dev', async (c) => {
    const [email] = allowedEmails(c.env);
    if (c.env.DEV_LOGIN !== 'true' || !isLocalRequest(c.env, c.req.url) || !email) throw notFound();
    await startSession(c, email);
    await recordAudit(connect(c.env.DB), 'auth.sign_in', `${email} (local)`);
    return c.redirect('/');
  })
  .get('/me', async (c) => {
    const session = await findSession(c);
    if (!session) throw unauthorized();
    return c.json({ email: session.email, csrfToken: session.csrfToken });
  })
  .post('/logout', requireAdmin, async (c) => {
    const { id, email } = c.var.session;
    const db = connect(c.env.DB);
    await revokeSession(db, id);
    await recordAudit(db, 'auth.sign_out', email);
    clearSessionCookie(c);
    return c.body(null, 204);
  });
