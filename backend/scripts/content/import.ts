/**
 * Publishes the content of a folder: `content.mjs`, `pages.mjs` and the files in `media/`.
 *
 * Local: replaces everything in the local database.
 * --remote: fills a new site. Refuses when it has any content, and never deletes. Wrangler needs
 * the workers.dev subdomain for the connection, so deploy the Worker first.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { getPlatformProxy, unstable_readConfig } from 'wrangler';
import type { Env } from '../../src/env';
import { readContent } from './read';
import { remoteConfig } from './remote-config';
import { fillEmptySite, replaceContent } from './write';
import '../ensure-assets.mjs';

const { values, positionals } = parseArgs({
  // pnpm passes on the `--` that separates its own options.
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: { remote: { type: 'boolean', default: false } },
  allowPositionals: true,
});
const folder = positionals[0]
  ? resolve(process.env.INIT_CWD ?? '.', positionals[0])
  : join(import.meta.dirname, '../../../.local/profile');

async function importRemote(content: Awaited<ReturnType<typeof readContent>>): Promise<void> {
  const config = remoteConfig(unstable_readConfig({ config: 'wrangler.jsonc' }));
  const directory = mkdtempSync(join(tmpdir(), 'portfolio-import-'));
  try {
    const configPath = join(directory, 'wrangler.json');
    writeFileSync(configPath, JSON.stringify(config));
    const { env, dispose } = await getPlatformProxy<Env>({ configPath, persist: false });
    await fillEmptySite(env, content).finally(dispose);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

async function importLocal(content: Awaited<ReturnType<typeof readContent>>): Promise<void> {
  const { env, dispose } = await getPlatformProxy<Env>({ remoteBindings: false });
  await replaceContent(env, content).finally(dispose);
}

const content = await readContent(folder);
await (values.remote ? importRemote(content) : importLocal(content));
const { entries, pages, files } = content;
console.log(
  `Published ${entries.length} entries, ${pages.length} pages and ${files.length} files.`,
);
