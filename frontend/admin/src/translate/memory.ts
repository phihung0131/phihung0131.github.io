import type { Locale } from '@portfolio/contract';

/**
 * Remembers which text this browser got from a translation, to tell it from text that the
 * author wrote or corrected by hand. Only hashes are stored, never the text.
 */
const KEY = 'translated';
const LIMIT = 2000;

/** The same for equal values, whatever the order of their properties. */
function canonical(value: unknown): string {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join()}]`;
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([key, item]) => `${key}:${canonical(item)}`).join()}}`;
}

/** FNV-1a, twice with different starts. Enough to recognise a text, and not a secret. */
function hash(value: unknown): string {
  const text = canonical(value);
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let index = 0; index < text.length; index++) {
    a = Math.imul(a ^ text.charCodeAt(index), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(index), 0x85ebca6b);
  }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

type Note = { translation: string; source: string };

/** Notes by place, oldest first. A place is one language of one field of one record. */
function read(): Map<string, Note> {
  try {
    return new Map(JSON.parse(localStorage.getItem(KEY) ?? '[]') as [string, Note][]);
  } catch {
    return new Map();
  }
}

function write(notes: Map<string, Note>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...notes].slice(-LIMIT)));
  } catch {
    // Without the note the author is asked before the text is replaced, which is safe.
  }
}

/** `scope` names the record. */
export const placeOf = (scope: string, field: string, to: Locale) => `${scope}#${field}.${to}`;

export function remember(place: string, source: unknown, translation: unknown) {
  const notes = read();
  notes.delete(place);
  write(notes.set(place, { translation: hash(translation), source: hash(source) }));
}

/** A new record gets its id, and with it another scope, when it is saved for the first time. */
export function moveNotes(from: string, to: string) {
  const moved = [...read()].map(([place, note]): [string, Note] => [
    place.startsWith(`${from}#`) ? to + place.slice(from.length) : place,
    note,
  ]);
  write(new Map(moved));
}

/** `null` when the text in this place is not a translation, or was changed after it. */
export function translationState(
  place: string,
  source: unknown,
  text: unknown,
): 'current' | 'outdated' | null {
  const note = read().get(place);
  if (note?.translation !== hash(text)) return null;
  return note.source === hash(source) ? 'current' : 'outdated';
}
