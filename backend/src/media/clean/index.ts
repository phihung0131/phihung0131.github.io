import type { MEDIA_LIMITS } from '@portfolio/contract';
import { cleanAvif } from './avif';
import { ascii, type CleanFile, UncleanFile } from './bytes';
import { cleanJpeg } from './jpeg';
import { cleanPng } from './png';
import { cleanWebp } from './webp';

export type MediaType = (typeof MEDIA_LIMITS.types)[number];

/** Trusts only the content. The file name and the type sent by the browser are ignored. */
export function detectType(bytes: Uint8Array): MediaType | null {
  if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (ascii(bytes, 0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  if (ascii(bytes, 4, 8) === 'ftypavif') return 'image/avif';
  if (ascii(bytes, 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

/** Document properties such as the author stay in the file: they cannot be removed reliably. */
function cleanPdf(bytes: Uint8Array): CleanFile {
  if (!ascii(bytes, Math.max(0, bytes.length - 1024), 1024).includes('%%EOF'))
    throw new UncleanFile('Truncated PDF');
  return { bytes, width: null, height: null };
}

const cleaners: Record<MediaType, (bytes: Uint8Array) => CleanFile> = {
  'image/png': cleanPng,
  'image/jpeg': cleanJpeg,
  'image/webp': cleanWebp,
  'image/avif': cleanAvif,
  'application/pdf': cleanPdf,
};

export const cleanFile = (type: MediaType, bytes: Uint8Array) => cleaners[type](bytes);
export { UncleanFile };
