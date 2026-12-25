import {
  CALLOUT_TONES,
  DOC_MARKS,
  DOC_NODES,
  type DocNode,
  EMPTY_DOC,
  idSchema,
  linkHrefSchema,
} from '@portfolio/contract';
import type { JSONContent } from '@tiptap/core';

type Attrs = Record<string, unknown>;
type Mark = NonNullable<DocNode['marks']>[number];

const LANGUAGE = /^[a-z0-9+#-]{1,30}$/i;

const clampInteger = (value: unknown, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.trunc(Number(value)) || min));
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : '';
const spans = (attrs: Attrs) => ({
  colspan: clampInteger(attrs.colspan, 1, 20),
  rowspan: clampInteger(attrs.rowspan, 1, 100),
});

/** Exactly the attributes that the contract allows. Every other attribute is left out. */
const attributes: Partial<Record<DocNode['type'], (attrs: Attrs) => DocNode['attrs']>> = {
  heading: ({ level }) => ({ level: clampInteger(level, 2, 4) }),
  orderedList: ({ start }) => ({ start: clampInteger(start ?? 1, 0, 100_000) }),
  taskItem: ({ checked }) => ({ checked: checked === true }),
  codeBlock: ({ language }) => ({
    language: typeof language === 'string' && LANGUAGE.test(language) ? language : null,
  }),
  image: ({ mediaId, alt, caption }) => ({
    mediaId: String(mediaId),
    alt: text(alt, 300),
    caption: text(caption, 300),
  }),
  callout: ({ tone }) => ({ tone: CALLOUT_TONES.find((known) => known === tone) ?? 'info' }),
  tableHeader: spans,
  tableCell: spans,
};

const isNodeType = (type: unknown): type is DocNode['type'] =>
  (DOC_NODES as readonly unknown[]).includes(type);

function toMark(mark: { type: string; attrs?: Attrs }): Mark[] {
  if (mark.type === 'link') {
    const href = linkHrefSchema.safeParse(mark.attrs?.href);
    return href.success ? [{ type: 'link', attrs: { href: href.data } }] : [];
  }
  const type = DOC_MARKS.find((known) => known === mark.type);
  return type ? [{ type }] : [];
}

function toNode(node: JSONContent): DocNode[] {
  if (!isNodeType(node.type)) return [];
  if (node.type === 'text') {
    if (!node.text) return [];
    const marks = (node.marks ?? []).flatMap(toMark);
    return [{ type: 'text', text: node.text, ...(marks.length > 0 && { marks }) }];
  }
  if (node.type === 'image' && !idSchema.safeParse(node.attrs?.mediaId).success) return [];
  const attrs = attributes[node.type]?.(node.attrs ?? {});
  const content = (node.content ?? []).flatMap(toNode);
  return [{ type: node.type, ...(attrs && { attrs }), ...(content.length > 0 && { content }) }];
}

const isBlank = (node: DocNode) => node.type === 'paragraph' && !node.content?.length;

/**
 * Editor state to stored document. The editor adds an empty line below a final code block or
 * image as soon as the cursor moves. Such lines are left out, or a click would count as an edit.
 */
export function toDoc(json: JSONContent): DocNode {
  const [doc] = toNode(json);
  const content = doc?.type === 'doc' ? (doc.content ?? []) : [];
  const end = content.findLastIndex((node) => !isBlank(node)) + 1;
  return end > 0 ? { type: 'doc', content: content.slice(0, end) } : EMPTY_DOC;
}

/** Stored document to editor state. The editor needs at least one block. */
export const fromDoc = (doc: DocNode): JSONContent =>
  (doc.content?.length ? doc : EMPTY_DOC) as JSONContent;

/**
 * Headings, lists, tables, images and code without the prose, as a frame for a translation.
 * Code is the same in every language, so it stays.
 */
export function outline(node: DocNode): DocNode {
  if (node.type === 'codeBlock') return node;
  const attrs = node.type === 'image' ? { ...node.attrs, alt: '', caption: '' } : node.attrs;
  const content = node.content?.filter((child) => child.type !== 'text').map(outline);
  return { type: node.type, ...(attrs && { attrs }), ...(content?.length && { content }) };
}
