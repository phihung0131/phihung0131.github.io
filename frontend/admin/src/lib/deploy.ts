import type { AuditRecord, DeployState } from '@portfolio/contract';
import { toast } from 'sonner';
import { t } from '@/strings';
import { keys, queryClient } from './queries';

export type DeployResult = { failed: boolean; at: string };

/**
 * The newest deploy result in the audit log. A change made in the background, such as moving
 * a page, reports a failed deploy only there. A log starts with its newest record.
 */
export function lastDeploy(audit: readonly AuditRecord[]): DeployResult | null {
  const last = audit.find(
    ({ action, target }) =>
      action === 'deploy.failed' ||
      action === 'deploy.queued' ||
      (action === 'deploy.request' && target === 'queued'),
  );
  return last ? { failed: last.action === 'deploy.failed', at: last.createdAt } : null;
}

/** Tells the author what was done and whether the public site will follow. */
export function reportDeploy(done: string, deploy: DeployState) {
  void queryClient.invalidateQueries({ queryKey: keys.audit });
  const description = t.deploy.explain[deploy.status];
  if (deploy.status === 'queued') toast.success(done, { description });
  else toast.warning(done, { description, duration: 10_000 });
}
