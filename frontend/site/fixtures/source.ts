import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { MediaRecord, SiteSnapshot } from '@portfolio/contract';
import { type Cover, drawCover, drawLogo, drawPortrait } from './art';
import { id, t } from './build';
import { pages } from './pages';
import { collections, profile, settings } from './profile';

/** The owner's photo is used on their own computer only. It is ignored by git. */
const LOCAL_PORTRAIT = resolve('../../.local/portrait.png');

const covers: Record<Cover, MediaRecord['alt']> = {
  facade: t('Mặt đứng kính và bê tông, hình minh hoạ', 'Glass and concrete facade, illustration'),
  stairs: t('Bậc thang bê tông, hình minh hoạ', 'Concrete stairs, illustration'),
  plan: t('Mặt bằng công trình, hình minh hoạ', 'Building floor plan, illustration'),
  arches: t('Dãy vòm, hình minh hoạ', 'Row of arches, illustration'),
  towers: t('Các khối nhà cao, hình minh hoạ', 'Tall buildings, illustration'),
};

const files = new Map<string, () => Promise<Uint8Array>>([
  [id('portrait'), () => readFile(LOCAL_PORTRAIT).catch(drawPortrait)],
  ...Object.keys(covers).map((key) => [id(key), () => drawCover(key as Cover)] as const),
  ...[0, 1, 2, 3, 4].map((n) => [id(`logo-${n}`), () => drawLogo(n)] as const),
]);

const alt = new Map<string, MediaRecord['alt']>([
  [id('portrait'), t('Chân dung Đỗ Nguyễn Minh Khôi', 'Portrait of Đỗ Nguyễn Minh Khôi')],
  ...Object.entries(covers).map(([key, text]) => [id(key), text] as const),
]);

const generatedAt = '2025-12-20T02:00:00.000Z';

const snapshot: SiteSnapshot = {
  generatedAt,
  profile,
  settings,
  collections,
  pages,
  media: [...files.keys()].map((mediaId) => ({
    id: mediaId,
    filename: 'demo.png',
    mime: 'image/png',
    size: 0,
    width: null,
    height: null,
    alt: alt.get(mediaId) ?? t('', ''),
    createdAt: generatedAt,
  })),
};

export const fixtureSource = {
  snapshot: async (): Promise<unknown> => snapshot,
  media: async (mediaId: string) => {
    const read = files.get(mediaId);
    if (!read) throw new Error(`Unknown demo file ${mediaId}`);
    return read();
  },
};
