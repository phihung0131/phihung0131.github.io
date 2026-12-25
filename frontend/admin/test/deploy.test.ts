import { expect, it } from 'vitest';
import { lastDeploy } from '../src/lib/deploy';

const row = (action: string, target = '') => ({ id: action, action, target, createdAt: action });

it('reads the newest deploy result from the audit log', () => {
  expect(lastDeploy([])).toBeNull();
  expect(lastDeploy([row('page.move'), row('deploy.request', 'not_configured')])).toBeNull();
  expect(lastDeploy([row('page.move'), row('deploy.failed'), row('deploy.queued')])?.failed).toBe(
    true,
  );
  expect(lastDeploy([row('deploy.queued'), row('deploy.failed')])?.failed).toBe(false);
  expect(lastDeploy([row('deploy.request', 'queued'), row('deploy.failed')])?.failed).toBe(false);
  // A manual request that failed writes both rows.
  expect(lastDeploy([row('deploy.request', 'failed'), row('deploy.failed')])?.failed).toBe(true);
});
