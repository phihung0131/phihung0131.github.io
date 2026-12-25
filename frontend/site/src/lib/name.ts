import { measure } from './font';

const NAME_STYLE = { weight: 600, letterSpacing: -0.04 };

const STRETCHES = [122, 112, 104, 96, 88, 80, 72, 64];
const ONE_LINE = 8;
const TWO_LINES = 4.7;

export function splitName(name: string): string[] {
  const words = name.trim().split(/\s+/);
  const options = words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length));
  return options.toSorted((a, b) => longest(a) - longest(b))[0] ?? [name.trim()];
}

export function fitLines(lines: string[], limit: number) {
  const fits = STRETCHES.map((stretch) => ({
    stretch,
    em: Math.max(...lines.map((line) => measure(line, { ...NAME_STYLE, stretch }))),
  }));
  const best = fits.find(({ em }) => em <= limit) ?? fits.at(-1);
  return { stretch: best?.stretch ?? 100, em: Math.max(best?.em ?? limit, limit * 0.7) };
}

export function nameCss(name: string): string {
  const wide = fitLines([name.trim()], ONE_LINE);
  const narrow = fitLines(splitName(name), TWO_LINES);
  return [
    `--name-stretch:${wide.stretch}%`,
    `--name-em:${wide.em.toFixed(3)}`,
    `--name-stretch-narrow:${narrow.stretch}%`,
    `--name-em-narrow:${narrow.em.toFixed(3)}`,
  ].join(';');
}
