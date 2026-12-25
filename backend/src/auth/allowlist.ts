import type { Env } from '../env';

const normalize = (email: string) => email.trim().toLowerCase();

export const allowedEmails = (env: Env): string[] =>
  (env.ADMIN_EMAILS ?? '').split(',').map(normalize).filter(Boolean);

export const isAllowedEmail = (env: Env, email: string): boolean =>
  allowedEmails(env).includes(normalize(email));
