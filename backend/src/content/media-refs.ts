import type { Db } from '../db/client';
import { inJsonList } from '../db/client';
import { media } from '../db/schema';
import { invalidInput } from '../lib/errors';

/** Every contract property that holds media ids. `credentialId` is plain text. */
export const IMAGE_FIELDS = [
  'portraitId',
  'socialImageId',
  'logoId',
  'coverId',
  'imageId',
  'galleryIds',
  'mediaId',
];
export const FILE_FIELDS = ['fileId'];

type References = { images: Set<string>; files: Set<string> };

function collect(value: unknown, refs: References): void {
  if (typeof value !== 'object' || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    const target = IMAGE_FIELDS.includes(key)
      ? refs.images
      : FILE_FIELDS.includes(key)
        ? refs.files
        : null;
    if (!target) collect(child, refs);
    else for (const id of [child].flat()) if (typeof id === 'string') target.add(id);
  }
}

function findReferences(data: object): References {
  const refs: References = { images: new Set(), files: new Set() };
  collect(data, refs);
  return refs;
}

export function referencedMedia(data: object): string[] {
  const { images, files } = findReferences(data);
  return [...images.union(files)];
}

export async function assertMediaExists(db: Db, data: object): Promise<void> {
  const { images, files } = findReferences(data);
  const ids = [...images.union(files)];
  if (ids.length === 0) return;
  const rows = await db
    .select({ id: media.id, mime: media.mime })
    .from(media)
    .where(inJsonList(media.id, ids));
  if (rows.length !== ids.length) throw invalidInput('A file that is used here does not exist');
  if (rows.some((row) => images.has(row.id) && !row.mime.startsWith('image/')))
    throw invalidInput('A PDF cannot be used as an image');
}
