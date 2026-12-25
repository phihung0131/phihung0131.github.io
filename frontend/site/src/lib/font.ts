import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { create, type Font } from 'fontkit';

export type LetterStyle = { stretch: number; weight: number; letterSpacing: number };

const files = ['latin', 'vietnamese'].map((subset) =>
  create(
    readFileSync(
      resolve(
        `node_modules/@fontsource-variable/archivo/files/archivo-${subset}-wdth-normal.woff2`,
      ),
    ),
  ),
) as Font[];

const instances = new Map<string, Font[]>();
function fontsFor({ stretch, weight }: LetterStyle): Font[] {
  const key = `${stretch} ${weight}`;
  const fonts =
    instances.get(key) ?? files.map((font) => font.getVariation({ wght: weight, wdth: stretch }));
  instances.set(key, fonts);
  return fonts;
}

/** Each letter comes from the first file that has it. Letters outside both files are skipped. */
function glyphs(text: string, style: LetterStyle) {
  const fonts = fontsFor(style);
  return Array.from(text.normalize('NFC')).flatMap((letter) => {
    const code = letter.codePointAt(0) ?? 0;
    const font = fonts.find((candidate) => candidate.hasGlyphForCodePoint(code));
    if (!font) return [];
    const glyph = font.glyphForCodePoint(code);
    return [{ glyph, unitsPerEm: font.unitsPerEm, advance: glyph.advanceWidth / font.unitsPerEm }];
  });
}

/** Width of a line in em. */
export const measure = (text: string, style: LetterStyle): number =>
  glyphs(text, style).reduce((sum, { advance }) => sum + advance + style.letterSpacing, 0);

/** A line of text as SVG shapes, so that no font has to be installed where the build runs. */
export function drawLine(text: string, style: LetterStyle, x: number, y: number, size: number) {
  let cursor = x;
  const shapes = glyphs(text, style).map(({ glyph, unitsPerEm, advance }) => {
    const scale = size / unitsPerEm;
    const shape = `<path transform="translate(${cursor} ${y}) scale(${scale} ${-scale})" d="${glyph.path.toSVG()}"/>`;
    cursor += (advance + style.letterSpacing) * size;
    return shape;
  });
  return shapes.join('');
}

export function wrapLines(text: string, style: LetterStyle, maxEm: number): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const joined = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && measure(joined, style) <= maxEm) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}
