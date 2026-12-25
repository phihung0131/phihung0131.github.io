import type { Editor } from '@tiptap/core';
import { toSlug } from '@/lib/slug';
import type { BlockCommand } from './blocks';

export type SlashQuery = { from: number; to: number; text: string };

/** The text after a slash that starts a word, up to the cursor. */
export function readSlash(editor: Editor): SlashQuery | null {
  const { selection } = editor.state;
  const { $from } = selection;
  if (!selection.empty || !$from.parent.isTextblock || $from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
  const match = /(?:^|\s)\/([\p{L}\d ]{0,20})$/u.exec(before);
  if (!match) return null;
  const text = match[1] ?? '';
  return { from: $from.pos - text.length - 1, to: $from.pos, text };
}

export function matchBlocks(blocks: BlockCommand[], text: string) {
  const query = toSlug(text);
  return blocks.filter((block) => `${toSlug(block.name)} ${toSlug(block.search)}`.includes(query));
}
