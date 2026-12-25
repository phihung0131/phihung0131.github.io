import type { DocNode } from '@portfolio/contract';

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);

/** ASCII anchor: "Triển khai đầu tiên" becomes "trien-khai-dau-tien". */
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replaceAll('đ', 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function docText(node: DocNode): string {
  if (node.type === 'text') return node.text ?? '';
  const inline = node.type === 'paragraph' || node.type === 'heading';
  return (node.content ?? []).map(docText).join(inline ? '' : ' ');
}

const WORDS_PER_MINUTE = 220;
export const readingMinutes = (doc: DocNode) =>
  Math.max(1, Math.round(docText(doc).split(/\s+/).filter(Boolean).length / WORDS_PER_MINUTE));

export type TextBlock = { type: 'paragraph'; text: string } | { type: 'list'; items: string[] };

/** Plain text fields: blank lines separate paragraphs, and "- " lines become a list. */
export function textBlocks(value: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let open = false;
  for (const raw of value.split('\n')) {
    const line = raw.trim();
    const last = blocks.at(-1);
    const item = /^[-•*]\s+(.+)$/.exec(line)?.[1];
    if (item) {
      if (open && last?.type === 'list') last.items.push(item);
      else blocks.push({ type: 'list', items: [item] });
    } else if (line) {
      if (open && last?.type === 'paragraph') last.text += `\n${line}`;
      else blocks.push({ type: 'paragraph', text: line });
    }
    open = line !== '';
  }
  return blocks;
}

/** JSON inside a script element must not be able to close that element. */
export const jsonForScript = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');
