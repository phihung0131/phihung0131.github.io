import { MEDIA_LIMITS } from '@portfolio/contract';
import { ApiFailure } from '@/lib/api';

const MAX_SIDE = 2400;
const SVG_SIDE = 1024;
const GOOD_BYTES = 1.5 * 1024 * 1024;

export type Prepared = { file: File; width?: number; height?: number };

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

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

const isAccepted = (type: string) =>
  type === 'image/svg+xml' || (MEDIA_LIMITS.types as readonly string[]).includes(type);

export async function decodeImage(file: File) {
  if (!isAccepted(file.type)) throw new ApiFailure('unsupported_media', file.type);
  const image = await decode(file);
  const width = image.naturalWidth || SVG_SIDE;
  const height = image.naturalHeight || SVG_SIDE;
  if (file.type !== 'image/svg+xml') return { image, size: { width, height } };
  const scale = SVG_SIDE / Math.max(width, height);
  const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
  return { image, size };
}

export function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new ApiFailure('unsupported_media', 'Cannot draw on a canvas');
  return { canvas, context };
}

export const encode = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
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
export const extensionOf = (blob: Blob) => EXTENSIONS[blob.type];

export async function prepareUpload(file: File): Promise<Prepared> {
  if (file.type === 'application/pdf') {
    if (file.size > MEDIA_LIMITS.maxBytes) throw new ApiFailure('too_large', file.name);
    return { file };
  }
  const { image, size: natural } = await decodeImage(file);
  const size = fitWithin(natural.width, natural.height, MAX_SIDE);
  const { canvas, context } = canvasOf(size.width, size.height);
  context.drawImage(image, 0, 0, size.width, size.height);
  const blob = await encodeBest(canvas, file.type);
  if (blob.size > MEDIA_LIMITS.maxBytes) throw new ApiFailure('too_large', file.name);
  const name = `${file.name.replace(/\.[^.]*$/, '') || 'image'}.${extensionOf(blob)}`;
  return { file: new File([blob], name, { type: blob.type }), ...size };
}
