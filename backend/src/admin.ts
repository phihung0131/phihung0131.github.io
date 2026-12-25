import type { AuditRecord } from '@portfolio/contract';
import { desc } from 'drizzle-orm';
import { Hono } from 'hono';
import { recordAudit } from './audit';
import { requireAdmin } from './auth/guards';
import { listSessions, revokeSession } from './auth/sessions';
import { buildBackup } from './backup';
import { connect, isoTime } from './db/client';
import { auditLog } from './db/schema';
import { requestDeploy } from './deploy';
import { entryRoutes } from './entries/routes';
import type { AppEnv } from './env';
import { notFound } from './lib/errors';
import { readId } from './lib/input';
import { mediaRoutes } from './media/routes';
import { messageRoutes } from './messages';
import { pageRoutes } from './pages/routes';
import { translateRoutes } from './translate/routes';
import { readVisitStats } from './visits/store';

const AUDIT_LIST_LIMIT = 200;

export const adminRoutes = new Hono<AppEnv>()
  .use(requireAdmin)
  .route('/entries', entryRoutes)
  .route('/pages', pageRoutes)
  .route('/media', mediaRoutes)
  .route('/messages', messageRoutes)
  .route('/translate', translateRoutes)
  .get('/visits', async (c) => c.json(await readVisitStats(connect(c.env.DB), Date.now())))
  .get('/sessions', async (c) => c.json(await listSessions(connect(c.env.DB), c.var.session.id)))
  .delete('/sessions/:id', async (c) => {
    const id = readId(c);
    const db = connect(c.env.DB);
    if (!(await revokeSession(db, id))) throw notFound();
    await recordAudit(db, 'session.revoke', id);
    return c.body(null, 204);
  })
  .get('/audit', async (c) => {
    const rows = await connect(c.env.DB)
      .select()
      .from(auditLog)
      .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
      .limit(AUDIT_LIST_LIMIT);
    const records: AuditRecord[] = rows.map((row) => ({
      ...row,
      createdAt: isoTime(row.createdAt),
    }));
    return c.json(records);
  })
  .get('/backup', async (c) => {
    const db = connect(c.env.DB);
    const backup = await buildBackup(db);
    await recordAudit(db, 'backup.download', c.var.session.email);
    const day = isoTime(Date.now()).slice(0, 10);
    return c.body(backup, 200, {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="portfolio-backup-${day}.json"`,
    });
  })
  .post('/deploy', async (c) => {
    const state = await requestDeploy(c.env);
    await recordAudit(connect(c.env.DB), 'deploy.request', state.status);
    return c.json(state);
  });
