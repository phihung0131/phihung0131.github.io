import { measure } from './font';

/** Must match .hero-name in Hero.astro. */
const NAME_STYLE = { weight: 600, letterSpacing: -0.04 };

/** Widest first. Archivo goes from 62 to 125. */
const STRETCHES = [122, 112, 104, 96, 88, 80, 72, 64];
/** Length, in em, that a line may reach before narrower letters are used. */
const LIMIT = 4.7;

/** Splits a name into the two most even lines. */
export function splitName(name: string): string[] {
  const words = name.trim().split(/\s+/);
  const options = words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length));
  return options.toSorted((a, b) => longest(a) - longest(b))[0] ?? [name.trim()];
}

/** Long names use narrower letters, so that every name fills its column at a similar height. */
export function fitLines(lines: string[]) {
  const fits = STRETCHES.map((stretch) => ({
    stretch,
    em: Math.max(...lines.map((line) => measure(line, { ...NAME_STYLE, stretch }))),
  }));
  const best = fits.find(({ em }) => em <= LIMIT) ?? fits.at(-1);
  // Very short names would otherwise become too tall.
  return { stretch: best?.stretch ?? 100, em: Math.max(best?.em ?? LIMIT, LIMIT * 0.7) };
}

export function nameCss(name: string): string {
  const { stretch, em } = fitLines(splitName(name));
  return `--name-stretch:${stretch}%;--name-em:${em.toFixed(3)}`;
}
