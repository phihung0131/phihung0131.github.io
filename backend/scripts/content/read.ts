import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildContent } from './build';

const load = async (path: string) => (await import(pathToFileURL(path).href)).default;

/** Reads `content.mjs`, the files in `media/`, and `pages.mjs` when there is one. */
export async function readContent(folder: string) {
  const pagesFile = join(folder, 'pages.mjs');
  return buildContent(
    await load(join(folder, 'content.mjs')),
    existsSync(pagesFile) ? await load(pagesFile) : [],
    (name) => new File([readFileSync(join(folder, 'media', name))], basename(name)),
  );
}
