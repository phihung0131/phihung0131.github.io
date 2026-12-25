import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { SiteSnapshot } from '@portfolio/contract';
import type { AstroIntegration } from 'astro';
import { fixtureSource } from '../fixtures/source';
import { mediaFileName } from '../src/lib/media-file';
import { parseSnapshot } from '../src/lib/snapshot-schema';

const PARALLEL_DOWNLOADS = 6;

type Source = {
  snapshot: () => Promise<unknown>;
  media: (id: string) => Promise<Uint8Array>;
};

function apiSource(apiUrl: string | null, token: string | undefined): Source {
  if (!apiUrl || !token)
    throw new Error('Set API_URL and BUILD_TOKEN, or SITE_FIXTURE=1 for the demo content.');
  const get = async (path: string, what: string) => {
    const response = await fetch(`${apiUrl}/api/build/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(60_000),
    }).catch(() => {
      throw new Error(`Could not reach the API to load ${what}.`);
    });
    if (!response.ok) throw new Error(`The API returned HTTP ${response.status} for ${what}.`);
    return response;
  };
  return {
    snapshot: async () => {
      const response = await get('snapshot', 'the snapshot');
      return response.json().catch(() => {
        throw new Error('The API returned a snapshot that is not valid JSON.');
      });
    },
    media: async (id) => (await get(`media/${id}`, `media ${id}`)).bytes(),
  };
}

async function writeContent(source: Source, directory: string): Promise<SiteSnapshot> {
  const snapshot = parseSnapshot(await source.snapshot());
  // Start clean so that content removed from the snapshot, or demo content, cannot remain.
  await rm(directory, { recursive: true, force: true });
  await mkdir(`${directory}media`, { recursive: true });
  await writeFile(`${directory}snapshot.json`, JSON.stringify(snapshot));
  for (let i = 0; i < snapshot.media.length; i += PARALLEL_DOWNLOADS) {
    const batch = snapshot.media.slice(i, i + PARALLEL_DOWNLOADS);
    await Promise.all(
      batch.map(async (record) =>
        writeFile(`${directory}media/${mediaFileName(record)}`, await source.media(record.id)),
      ),
    );
  }
  return snapshot;
}

/** Puts published content in `.content/`, which is ignored by git, before Astro starts. */
export function content(options: { fixture: boolean; apiUrl: string | null }): AstroIntegration {
  return {
    name: 'portfolio-content',
    hooks: {
      'astro:config:setup': async ({ command, config, logger }) => {
        if (command !== 'build' && command !== 'dev') return;
        const source = options.fixture
          ? fixtureSource
          : apiSource(options.apiUrl, process.env.BUILD_TOKEN);
        const snapshot = await writeContent(
          source,
          fileURLToPath(new URL('.content/', config.root)),
        );
        const from = options.fixture ? 'demo content' : 'the API';
        logger.info(
          `Loaded ${snapshot.pages.length} pages and ${snapshot.media.length} files from ${from}`,
        );
      },
    },
  };
}
