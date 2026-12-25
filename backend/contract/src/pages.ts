import { z } from 'zod';
import { idSchema, localizedText, slugSchema } from './common';

/** The only editor nodes and marks the backend stores and the site renders. */
export const DOC_NODES = [
  'doc',
  'paragraph',
  'text',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'hardBreak',
  'image',
  'callout',
  'table',
  'tableRow',
  'tableHeader',
  'tableCell',
] as const;
export const DOC_MARKS = ['bold', 'italic', 'strike', 'underline', 'code', 'link'] as const;
export const CALLOUT_TONES = ['info', 'success', 'warning', 'danger'] as const;

/**
 * Attributes: heading {level 2-4}, orderedList {start}, taskItem {checked},
 * codeBlock {language}, image {mediaId, alt, caption}, callout {tone},
 * tableHeader and tableCell {colspan, rowspan}, link {href}.
 * Images refer to a media id and never to a URL. Unknown attributes are rejected.
 */
export type DocNode = {
  type: (typeof DOC_NODES)[number];
  attrs?: Record<string, string | number | boolean | null>;
  content?: DocNode[];
  text?: string;
  marks?: { type: (typeof DOC_MARKS)[number]; attrs?: { href: string } }[];
};

const attrSchemas: Partial<Record<DocNode['type'], z.ZodType>> = {
  heading: z.strictObject({ level: z.number().int().min(2).max(4) }),
  orderedList: z.strictObject({ start: z.number().int().min(0).max(100000) }),
  taskItem: z.strictObject({ checked: z.boolean() }),
  codeBlock: z.strictObject({
    language: z
      .string()
      .regex(/^[a-z0-9+#-]{1,30}$/i)
      .nullable(),
  }),
  image: z.strictObject({
    mediaId: idSchema,
    alt: z.string().max(300),
    caption: z.string().max(300),
  }),
  callout: z.strictObject({ tone: z.enum(CALLOUT_TONES) }),
  tableHeader: z.strictObject({
    colspan: z.number().int().min(1).max(20),
    rowspan: z.number().int().min(1).max(100),
  }),
  tableCell: z.strictObject({
    colspan: z.number().int().min(1).max(20),
    rowspan: z.number().int().min(1).max(100),
  }),
};

export const linkHrefSchema = z.url({ protocol: /^(https?|mailto|tel)$/ }).max(2048);

const markSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['bold', 'italic', 'strike', 'underline', 'code']) }),
  z.strictObject({ type: z.literal('link'), attrs: z.strictObject({ href: linkHrefSchema }) }),
]);

const MAX_DEPTH = 20;
const MAX_NODES = 10_000;

function checkNode(value: unknown, depth: number, count: { n: number }): string | null {
  if (depth > MAX_DEPTH) return 'Document is nested too deeply';
  if (++count.n > MAX_NODES) return 'Document has too many nodes';
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'Invalid node';
  const { type, attrs, content, text, marks, ...rest } = value as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return 'Unknown node property';
  if (!(DOC_NODES as readonly unknown[]).includes(type)) return 'Unknown node type';
  const schema = attrSchemas[type as DocNode['type']];
  if (schema ? !schema.safeParse(attrs).success : attrs !== undefined)
    return `Invalid attributes on ${type}`;
  if (type === 'text' ? typeof text !== 'string' || text === '' : text !== undefined)
    return 'Invalid text';
  if (
    marks !== undefined &&
    (type !== 'text' || !z.array(markSchema).max(6).safeParse(marks).success)
  )
    return 'Invalid marks';
  if (content === undefined) return null;
  if (!Array.isArray(content)) return 'Invalid content';
  for (const child of content) {
    const error = checkNode(child, depth + 1, count);
    if (error) return error;
  }
  return null;
}

export const docSchema = z.custom<DocNode>().superRefine((value, ctx) => {
  const error =
    (value as DocNode | undefined)?.type === 'doc'
      ? checkNode(value, 0, { n: 0 })
      : 'Root must be a doc node';
  if (error) ctx.addIssue({ code: 'custom', message: error });
});

export const EMPTY_DOC: DocNode = { type: 'doc', content: [{ type: 'paragraph' }] };

export const visibilitySchema = z.enum(['private', 'public']);
export type Visibility = z.infer<typeof visibilitySchema>;

/** Editable content of a blog page. A page whose parentId is null is a space. */
export const pageDataSchema = z.strictObject({
  title: localizedText(200),
  excerpt: localizedText(400),
  body: z.strictObject({ vi: docSchema, en: docSchema }),
  icon: z.string().max(16),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  coverId: idSchema.nullable(),
});
export type PageData = z.infer<typeof pageDataSchema>;

export const createPageSchema = z.strictObject({
  parentId: idSchema.nullable(),
  slug: slugSchema,
  data: pageDataSchema,
});
export const movePageSchema = z.strictObject({
  parentId: idSchema.nullable(),
  /** Zero-based index among the new siblings. */
  index: z.number().int().min(0),
  version: z.number().int(),
});
