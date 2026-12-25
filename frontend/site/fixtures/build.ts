import { createHash } from 'node:crypto';
import type { DocNode, LocalizedText } from '@portfolio/contract';

/** Stable UUID for a readable key, so that fixture records can refer to each other by name. */
export function id(key: string): string {
  const hex = createHash('sha256').update(key).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export const t = (vi: string, en: string): LocalizedText => ({ vi, en });
export const same = (value: string): LocalizedText => ({ vi: value, en: value });

type Inline = string | DocNode;
type Mark = NonNullable<DocNode['marks']>[number];

const inline = (parts: Inline[]): DocNode[] =>
  parts.map((part) => (typeof part === 'string' ? { type: 'text', text: part } : part));
const node = (type: DocNode['type'], content: DocNode[], attrs?: DocNode['attrs']): DocNode =>
  attrs ? { type, attrs, content } : { type, content };

export const marked = (text: string, ...types: Exclude<Mark['type'], 'link'>[]): DocNode => ({
  type: 'text',
  text,
  marks: types.map((type) => ({ type })),
});
export const link = (text: string, href: string): DocNode => ({
  type: 'text',
  text,
  marks: [{ type: 'link', attrs: { href } }],
});
export const br: DocNode = { type: 'hardBreak' };
export const hr: DocNode = { type: 'horizontalRule' };

export const doc = (...content: DocNode[]) => node('doc', content);
export const p = (...parts: Inline[]) => node('paragraph', inline(parts));
export const h = (level: 2 | 3 | 4, text: string) => node('heading', inline([text]), { level });
export const quote = (text: string) => node('blockquote', [p(text)]);
export const callout = (tone: string, ...parts: Inline[]) =>
  node('callout', [p(...parts)], { tone });
export const code = (language: string | null, text: string) =>
  node('codeBlock', inline([text]), { language });
export const image = (key: string, alt: string, caption: string): DocNode => ({
  type: 'image',
  attrs: { mediaId: id(key), alt, caption },
});

const item = (value: string | DocNode[]) =>
  node('listItem', typeof value === 'string' ? [p(value)] : value);
export const ul = (...items: (string | DocNode[])[]) => node('bulletList', items.map(item));
export const ol = (start: number, ...items: (string | DocNode[])[]) =>
  node('orderedList', items.map(item), { start });
export const tasks = (...items: [boolean, string][]) =>
  node(
    'taskList',
    items.map(([checked, text]) => node('taskItem', [p(text)], { checked })),
  );

const cell = (type: 'tableHeader' | 'tableCell') => (text: string) =>
  node(type, [p(text)], { colspan: 1, rowspan: 1 });
export const table = (header: string[], ...rows: string[][]) =>
  node('table', [
    node('tableRow', header.map(cell('tableHeader'))),
    ...rows.map((row) => node('tableRow', row.map(cell('tableCell')))),
  ]);
