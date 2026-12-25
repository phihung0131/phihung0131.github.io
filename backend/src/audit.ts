import { sql } from 'drizzle-orm';
import type { Db } from './db/client';
import { auditLog } from './db/schema';
import { logError } from './lib/log';

const DAY = 24 * 60 * 60 * 1000;
const MAX_DENIED_PER_DAY = 20;

/**
 * Never throws. The change it describes is saved already, and what follows it, such as
 * the deploy that takes a private page off the site, must still happen.
 */
export async function recordAudit(db: Db, action: string, target: string): Promise<void> {
  try {
    await db.insert(auditLog).values({
      id: crypto.randomUUID(),
      action,
      target: target.slice(0, 300),
      createdAt: Date.now(),
    });
  } catch (error) {
    logError('Audit failed', error);
  }
}

/**
 * Anyone with a Google account can cause this record. The daily limits keep strangers from
 * using up the D1 writes, or from pushing real activity out of the visible log.
 */
export async function recordDeniedSignIn(db: Db, email: string): Promise<void> {
  const now = Date.now();
  const target = email.toLowerCase().slice(0, 300);
  const today = sql`action = 'auth.denied' and created_at > ${now - DAY}`;
  try {
    // The columns are in the order of the table definition.
    await db.insert(auditLog).select(sql`
      select ${crypto.randomUUID()}, 'auth.denied', ${target}, ${now}
      where not exists (select 1 from audit_log where ${today} and target = ${target})
        and (select count(*) from audit_log where ${today}) < ${MAX_DENIED_PER_DAY}`);
  } catch (error) {
    logError('Audit failed', error);
  }
}
