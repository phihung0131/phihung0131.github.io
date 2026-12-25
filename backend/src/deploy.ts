import type { DeployState } from '@portfolio/contract';
import type { Context } from 'hono';
import { recordAudit } from './audit';
import { connect } from './db/client';
import type { AppEnv, Env } from './env';

const BRANCH = 'main';

async function dispatchWorkflow(env: Env): Promise<string | null> {
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${env.GITHUB_WORKFLOW}/dispatches`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'portfolio-worker',
      },
      body: JSON.stringify({ ref: BRANCH }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? null : `GitHub answered ${response.status}`;
  } catch {
    return 'GitHub could not be reached';
  }
}

/** Never throws: content that is already saved stays saved when the site build cannot start. */
export async function requestDeploy(env: Env): Promise<DeployState> {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO || !env.GITHUB_WORKFLOW)
    return { status: 'not_configured', message: 'Automatic deploys are not configured' };
  const problem = await dispatchWorkflow(env);
  const db = connect(env.DB);
  // The admin app warns while the newest of these two records is a failure.
  if (!problem) {
    await recordAudit(db, 'deploy.queued', env.GITHUB_WORKFLOW);
    return { status: 'queued', message: 'The site build was requested' };
  }
  await recordAudit(db, 'deploy.failed', problem);
  return { status: 'failed', message: problem };
}

/** For routes whose response has no room for a DeployState. */
export function deployInBackground(c: Context<AppEnv>): void {
  c.executionCtx.waitUntil(requestDeploy(c.env));
}
