import { MEDIA_LIMITS } from '@portfolio/contract';
import { ApiFailure } from '@/lib/api';

const MAX_SIDE = 2400;
const SVG_SIDE = 1024;
/** Photos aim to stay below this, so that pages load quickly. */
const GOOD_BYTES = 1.5 * 1024 * 1024;

export type Prepared = { file: File; width?: number; height?: number };

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Decodes through an <img>, where a browser runs no scripts and loads no external files.
 * That makes it safe for an SVG from an unknown source.
 */
async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new ApiFailure('unsupported_media', `Cannot decode ${file.name}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function targetSize(image: HTMLImageElement, isSvg: boolean) {
  // An SVG without a size of its own reports 0 in some browsers.
  const width = image.naturalWidth || SVG_SIDE;
  const height = image.naturalHeight || SVG_SIDE;
  if (!isSvg) return fitWithin(width, height, MAX_SIDE);
  const scale = SVG_SIDE / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const encode = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new ApiFailure('unsupported_media', 'Cannot encode image')),
      type,
      quality,
    ),
  );

async function encodeBest(canvas: HTMLCanvasElement, sourceType: string): Promise<Blob> {
  if (sourceType === 'image/png' || sourceType === 'image/svg+xml') {
    const png = await encode(canvas, 'image/png');
    if (png.size <= GOOD_BYTES) return png;
  }
  const toPhoto = async (quality: number) => {
    const webp = await encode(canvas, 'image/webp', quality);
    // A browser that cannot write WebP silently returns PNG.
    return webp.type === 'image/webp' ? webp : encode(canvas, 'image/jpeg', quality);
  };
  let photo = await toPhoto(0.86);
  for (const quality of [0.75, 0.62]) if (photo.size > GOOD_BYTES) photo = await toPhoto(quality);
  return photo;
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

/**
 * Redraws every image before upload. This limits its size and drops EXIF data,
 * including the place where a photo was taken. PDF files are sent unchanged.
 */
export async function prepareUpload(file: File): Promise<Prepared> {
  const accepted: readonly string[] = [...MEDIA_LIMITS.types, 'image/svg+xml'];
  if (!accepted.includes(file.type)) throw new ApiFailure('unsupported_media', file.type);
  if (file.type === 'application/pdf') {
    if (file.size > MEDIA_LIMITS.maxBytes) throw new ApiFailure('too_large', file.name);
    return { file };
  }
  const image = await decode(file);
  const size = targetSize(image, file.type === 'image/svg+xml');
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(image, 0, 0, size.width, size.height);
  const blob = await encodeBest(canvas, file.type);
  if (blob.size > MEDIA_LIMITS.maxBytes) throw new ApiFailure('too_large', file.name);
  const name = `${file.name.replace(/\.[^.]*$/, '') || 'image'}.${EXTENSIONS[blob.type]}`;
  return { file: new File([blob], name, { type: blob.type }), ...size };
}
