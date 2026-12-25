import { getImage } from 'astro:assets';
import type { Locale } from '@portfolio/contract';
import type { ImageMetadata } from 'astro';
import { snapshot } from './content';
import { escapeHtml } from './text';

const images = import.meta.glob<ImageMetadata>('/.content/media/*.{png,jpg,webp,avif}', {
  eager: true,
  import: 'default',
});
const documents = import.meta.glob<string>('/.content/media/*.pdf', {
  eager: true,
  import: 'default',
  query: '?url',
});

const byId = <T>(files: Record<string, T>) =>
  new Map(
    Object.entries(files).map(([path, file]) => [path.split('/').at(-1)?.split('.')[0], file]),
  );
const imageById = byId(images);
const documentById = byId(documents);
const recordById = new Map(snapshot.media.map((m) => [m.id, m]));

export const findImage = (id: string | null) => (id ? imageById.get(id) : undefined);

const DEFAULT_WIDTHS = [480, 800, 1200, 1600];

export type PictureOptions = {
  /** Widths to generate. Those above the original are skipped. One shared set keeps builds short. */
  widths?: number[];
  sizes: string;
  /** Defaults to the description stored with the file. Use '' when the image is decorative. */
  alt?: string;
  locale: Locale;
  eager?: boolean;
};

/** Returns an empty string when the file is missing or is not an image. */
export async function pictureHtml(id: string | null, options: PictureOptions): Promise<string> {
  const src = findImage(id);
  if (!src || !id) return '';
  const wanted = options.widths ?? DEFAULT_WIDTHS;
  const fitting = wanted.filter((width) => width < src.width);
  const widths = fitting.length < wanted.length ? [...fitting, src.width] : fitting;
  const common = { src, widths, width: widths.at(-1) };
  const [avif, webp] = await Promise.all([
    getImage({ ...common, format: 'avif', quality: 60 }),
    getImage({ ...common, format: 'webp', quality: 78 }),
  ]);
  const alt = options.alt ?? recordById.get(id)?.alt[options.locale] ?? '';
  const sizes = escapeHtml(options.sizes);
  const loading = options.eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return (
    `<picture><source type="image/avif" srcset="${escapeHtml(avif.srcSet.attribute)}" sizes="${sizes}">` +
    `<img src="${escapeHtml(webp.src)}" srcset="${escapeHtml(webp.srcSet.attribute)}" sizes="${sizes}" ` +
    `alt="${escapeHtml(alt)}" width="${src.width}" height="${src.height}" decoding="async" ${loading}></picture>`
  );
}

/** Address of an attached file, such as a certificate scan. */
export async function fileUrl(id: string | null): Promise<string | null> {
  if (!id) return null;
  const image = imageById.get(id);
  if (!image) return documentById.get(id) ?? null;
  const width = Math.min(image.width, 1800);
  return (await getImage({ src: image, format: 'webp', width })).src;
}
