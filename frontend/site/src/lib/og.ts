import { resolve } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { snapshot } from './content';
import { drawLine, type LetterStyle, wrapLines } from './font';
import { mediaFileName } from './media-file';

const WIDTH = 1200;
const HEIGHT = 630;
const PHOTO_WIDTH = 440;
const PADDING = 60;
const TITLE_STYLE: LetterStyle = { stretch: 105, weight: 600, letterSpacing: -0.03 };
const TEXT_STYLE: LetterStyle = { stretch: 100, weight: 500, letterSpacing: -0.01 };

function mediaFile(id: string | null): string | null {
  const media = snapshot.media.find((item) => item.id === id);
  if (!media || media.mime === 'application/pdf') return null;
  return resolve(`.content/media/${mediaFileName(media)}`);
}

const cropped = (file: string, width: number, position: string) =>
  sharp(file).resize(width, HEIGHT, { fit: 'cover', position }).toBuffer();

/** Social picture chosen by the owner, if any. */
export async function chosenSocialImage(): Promise<Buffer | null> {
  const file = mediaFile(snapshot.settings?.socialImageId ?? null);
  return file
    ? sharp(await cropped(file, WIDTH, 'centre'))
        .png()
        .toBuffer()
    : null;
}

/** Uses the largest size at which the text fits, and cuts it at the last line otherwise. */
function fitText(
  text: string,
  style: LetterStyle,
  sizes: number[],
  width: number,
  maxLines: number,
) {
  const options = sizes.map((size) => ({ size, lines: wrapLines(text, style, width / size) }));
  const best = options.find(({ lines }) => lines.length <= maxLines) ?? options.at(-1);
  if (!best) return { size: 0, lines: [] };
  if (best.lines.length > maxLines)
    return {
      size: best.size,
      lines: [...best.lines.slice(0, maxLines - 1), `${best.lines[maxLines - 1]}…`],
    };
  return best;
}

/** Title on near-black, with the portrait along the right edge. */
export async function drawSocialImage(title: string, subtitle: string): Promise<Buffer> {
  const portrait = mediaFile(snapshot.profile?.portraitId ?? null);
  const width = WIDTH - (portrait ? PHOTO_WIDTH : 0) - 2 * PADDING;
  const heading = fitText(title, TITLE_STYLE, [104, 88, 74, 62, 52], width, 4);
  const text = fitText(subtitle, TEXT_STYLE, [32], width, 3);
  const headingLines = heading.lines.map((line, index) =>
    drawLine(
      line,
      TITLE_STYLE,
      PADDING,
      PADDING + heading.size * (0.95 + index * 1.18),
      heading.size,
    ),
  );
  const textLines = text.lines
    .toReversed()
    .map((line, index) =>
      drawLine(line, TEXT_STYLE, PADDING, HEIGHT - PADDING - index * text.size * 1.4, text.size),
    );
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">` +
    `<g fill="#eceeed">${headingLines.join('')}</g><g fill="#9ccfb8">${textLines.join('')}</g></svg>`;
  const layers: OverlayOptions[] = [{ input: Buffer.from(svg), left: 0, top: 0 }];
  if (portrait)
    layers.push({
      input: await cropped(portrait, PHOTO_WIDTH, 'top'),
      left: WIDTH - PHOTO_WIDTH,
      top: 0,
    });
  return sharp({ create: { width: WIDTH, height: HEIGHT, channels: 3, background: '#121819' } })
    .composite(layers)
    .png({ palette: true, quality: 90 })
    .toBuffer();
}
