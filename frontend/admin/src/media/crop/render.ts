import { canvasOf, decodeImage, encode, extensionOf, fitWithin } from '../prepare';
import { outputSide, placement, type Size, type View } from './geometry';

export type Background = 'white' | 'transparent';
export type CropSource = { image: HTMLImageElement; size: Size; hasTransparency: boolean };

const SAMPLE_SIDE = 256;

function findTransparency(image: HTMLImageElement, size: Size): boolean {
  const sample = fitWithin(size.width, size.height, SAMPLE_SIDE);
  const width = Math.max(1, sample.width);
  const height = Math.max(1, sample.height);
  const { context } = canvasOf(width, height);
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  for (let alpha = 3; alpha < data.length; alpha += 4) if ((data[alpha] ?? 255) < 250) return true;
  return false;
}

export async function openForCrop(file: File): Promise<CropSource> {
  const { image, size } = await decodeImage(file);
  return { image, size, hasTransparency: findTransparency(image, size) };
}

export async function renderSquare(
  source: CropSource,
  view: View,
  background: Background,
  original: File,
): Promise<File> {
  const side = outputSide(source.size, view.zoom);
  const { canvas, context } = canvasOf(side, side);
  if (background === 'white') {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, side, side);
  }
  const { left, top, width, height } = placement(source.size, view);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source.image, left * side, top * side, width * side, height * side);
  const isGraphic = ['image/png', 'image/svg+xml'].includes(original.type);
  const blob = await encode(canvas, isGraphic ? 'image/png' : 'image/webp', 1);
  const base = original.name.replace(/\.[^.]*$/, '').replace(/-square$/, '') || 'logo';
  return new File([blob], `${base}-square.${extensionOf(blob)}`, { type: blob.type });
}
