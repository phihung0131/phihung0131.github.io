import { TRANSLATE_LIMITS } from '@portfolio/contract';
import type { Translate } from './translator';

export const hasWords = (text: string) => /\p{L}/u.test(text);

/** Cuts after the last sentence, or else the last word, that fits. */
export function splitLong(text: string, max: number = TRANSLATE_LIMITS.characters): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const head = rest.slice(0, max);
    const sentence = Math.max(...['. ', '! ', '? '].map((end) => head.lastIndexOf(end) + 2));
    const word = head.lastIndexOf(' ') + 1;
    const cut = (sentence > 1 && sentence) || word || max;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return [...parts, rest];
}

/** One line of text. The spaces around it stay as they are. */
export async function translateLine(text: string, translate: Translate): Promise<string> {
  const parts = splitLong(text).map(async (part) => {
    if (!hasWords(part)) return part;
    const [, before = '', words = '', after = ''] = /^(\s*)(.*?)(\s*)$/s.exec(part) ?? [];
    return before + (await translate(words)).trim() + after;
  });
  return (await Promise.all(parts)).join('');
}

/** Plain text of a form field. Line breaks and "- " list markers carry its layout. */
export async function translateText(text: string, translate: Translate): Promise<string> {
  const lines = text.split('\n').map(async (line) => {
    const [marker = ''] = /^\s*(- )?/.exec(line) ?? [];
    return marker + (await translateLine(line.slice(marker.length), translate));
  });
  return (await Promise.all(lines)).join('\n');
}
