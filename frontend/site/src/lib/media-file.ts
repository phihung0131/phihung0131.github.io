import type { MediaRecord } from '@portfolio/contract';

const EXTENSIONS: Record<MediaRecord['mime'], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};

/** Name of the local copy of a media file. */
export const mediaFileName = ({ id, mime }: Pick<MediaRecord, 'id' | 'mime'>) =>
  `${id}.${EXTENSIONS[mime]}`;
