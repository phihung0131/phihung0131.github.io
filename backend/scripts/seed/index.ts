/** Replaces all content in the LOCAL database with fictional demo content. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import type { Env } from '../../src/env';
import { prepareMedia } from '../../src/media/store';
import { type Content, entryRow, pageRow } from '../content/rows';
import { replaceContent } from '../content/write';
import '../ensure-assets.mjs';
import { demoEntries, type MediaIds } from './entries';
import { certificatePdf, cover, logo, silhouette } from './images';
import { demoPages, type SeedPage } from './pages';

const PORTRAIT = join(import.meta.dirname, '../../../.local/portrait.png');
const HOUR = 60 * 60 * 1000;

const files: Record<keyof MediaIds, { name: string; bytes: () => Uint8Array }> = {
  portrait: {
    name: 'portrait.png',
    bytes: () => (existsSync(PORTRAIT) ? readFileSync(PORTRAIT) : silhouette()),
  },
  cloudLogo: { name: 'sample-cloud.png', bytes: () => logo([14, 116, 144]) },
  bankLogo: { name: 'example-bank.png', bytes: () => logo([30, 64, 175]) },
  schoolLogo: { name: 'sample-university.png', bytes: () => logo([185, 28, 28]) },
  issuerLogo: { name: 'sample-institute.png', bytes: () => logo([109, 40, 217]) },
  networkCover: { name: 'network.png', bytes: () => cover([15, 118, 110], [30, 58, 138]) },
  monitorCover: { name: 'monitoring.png', bytes: () => cover([88, 28, 135], [190, 24, 93]) },
  backupCover: { name: 'backup.png', bytes: () => cover([120, 53, 15], [21, 94, 117]) },
  certificate: {
    name: 'sample-certificate.pdf',
    bytes: () => certificatePdf('Sample certificate - demo data'),
  },
};

async function demoFiles() {
  const prepared: Content['files'] = [];
  const ids: Partial<MediaIds> = {};
  for (const [key, { name, bytes }] of Object.entries(files)) {
    const file = await prepareMedia(new File([Uint8Array.from(bytes())], name));
    prepared.push(file);
    ids[key as keyof MediaIds] = file.row.id;
  }
  return { prepared, ids: ids as MediaIds };
}

function demoEntryRows(ids: MediaIds): Content['entries'] {
  const byKind = Map.groupBy(demoEntries(ids), (entry) => entry.kind);
  return [...byKind.values()].flatMap((list) =>
    list.map(({ kind, data, draft }, position) => entryRow(kind, position, data, !draft)),
  );
}

function demoPageRows(list: SeedPage[], parentId: string | null, start: number): Content['pages'] {
  return list.flatMap(({ children = [], ...page }, position) => {
    const writtenAt = start - (position + 1) * 60 * HOUR;
    const row = pageRow({ ...page, parentId, position, writtenAt });
    return [row, ...demoPageRows(children, row.id, writtenAt)];
  });
}

const { prepared, ids } = await demoFiles();
const now = Date.now();
const content: Content = {
  files: prepared,
  entries: demoEntryRows(ids),
  pages: demoPageRows(demoPages(ids), null, now),
  messages: [
    {
      id: crypto.randomUUID(),
      name: 'Khách Mẫu',
      email: 'visitor@example.com',
      body: 'Đây là tin nhắn mẫu để thử hộp thư.',
      locale: 'vi',
      createdAt: now,
    },
  ],
};
const { env, dispose } = await getPlatformProxy<Env>({ remoteBindings: false });
await replaceContent(env, content).finally(dispose);
console.log(`Seeded ${content.pages.length} pages and ${prepared.length} files with demo data.`);
