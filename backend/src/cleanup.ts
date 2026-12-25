import { lt } from 'drizzle-orm';
import { deleteExpiredSessions } from './auth/sessions';
import { connect } from './db/client';
import { auditLog, pages } from './db/schema';
import { deleteOldVisitPages } from './visits/store';

const DAY = 24 * 60 * 60 * 1000;
const AUDIT_DAYS = 180;
const TRASH_DAYS = 30;

export async function cleanUp(database: D1Database, now: number): Promise<void> {
  const db = connect(database);
  await db.batch([
    deleteExpiredSessions(db, now),
    db.delete(auditLog).where(lt(auditLog.createdAt, now - AUDIT_DAYS * DAY)),
    db.delete(pages).where(lt(pages.trashedAt, now - TRASH_DAYS * DAY)),
    deleteOldVisitPages(db, now),
  ]);
}
