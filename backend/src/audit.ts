import { sql } from 'drizzle-orm';
import type { Db } from './db/client';
import { auditLog } from './db/schema';
import { logError } from './lib/log';

const DAY = 24 * 60 * 60 * 1000;
const MAX_DENIED_PER_DAY = 20;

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

export async function recordDeniedSignIn(db: Db, email: string): Promise<void> {
  const now = Date.now();
  const target = email.toLowerCase().slice(0, 300);
  const today = sql`action = 'auth.denied' and created_at > ${now - DAY}`;
  try {
    await db.insert(auditLog).select(sql`
      select ${crypto.randomUUID()}, 'auth.denied', ${target}, ${now}
      where not exists (select 1 from audit_log where ${today} and target = ${target})
        and (select count(*) from audit_log where ${today}) < ${MAX_DENIED_PER_DAY}`);
  } catch (error) {
    logError('Audit failed', error);
  }
}
