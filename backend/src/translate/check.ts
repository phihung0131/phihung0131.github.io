const TAG = /<\/?\d+>/g;
const URL_PATTERN = /https?:\/\/[^\s<>"']+/g;

const tagsOf = (text: string) => text.match(TAG) ?? [];

function isNested(tags: string[]): boolean {
  const open: string[] = [];
  for (const tag of tags) {
    if (!tag.startsWith('</')) open.push(tag);
    else if (open.pop() !== tag.replace('/', '')) return false;
  }
  return open.length === 0;
}

/** Word order can move whole tags, but none may appear, vanish or cross another. */
function keepsTags(source: string, translation: string): boolean {
  const before = tagsOf(source);
  const after = tagsOf(translation);
  if (before.toSorted().join() !== after.toSorted().join()) return false;
  return isNested(after) || !isNested(before);
}

const keepsLinks = (source: string, translation: string) =>
  (source.match(URL_PATTERN) ?? []).every((url) => translation.includes(url));

/** Generous, because a short label can grow a lot. Catches chatter, loops and lost sentences. */
function hasSaneLength(source: string, translation: string): boolean {
  const { length } = translation;
  return length <= source.length * 4 + 80 && length >= (source.length - 40) / 4;
}

export const isUsable = (source: string, translation: string): boolean =>
  translation.trim() !== '' &&
  keepsTags(source, translation) &&
  keepsLinks(source, translation) &&
  hasSaneLength(source, translation);

/** An unchanged product name is right. An unchanged sentence was probably skipped. */
export function isSkippedSentence(source: string, translation: string): boolean {
  const words =
    source
      .replace(TAG, '')
      .replace(URL_PATTERN, '')
      .match(/(?<!\S)\p{Ll}+/gu) ?? [];
  return words.length >= 5 && source.trim() === translation.trim();
}
