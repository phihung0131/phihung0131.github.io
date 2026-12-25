import type { Editor } from '@tiptap/core';
import {
  Code,
  Heading2,
  Heading3,
  Heading4,
  Image,
  Info,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  Minus,
  Pilcrow,
  Quote,
  Table,
} from 'lucide-react';
import { t } from '@/strings';

export type BlockCommand = {
  name: string;
  /** Extra words the slash menu finds the block by, without diacritics. */
  search: string;
  icon: LucideIcon;
  isActive?: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

const heading = (level: 2 | 3 | 4, icon: LucideIcon): BlockCommand => ({
  name: t.doc.heading(level),
  search: `heading h${level} tieu de`,
  icon,
  isActive: (editor) => editor.isActive('heading', { level }),
  run: (editor) => editor.chain().focus().setHeading({ level }).run(),
});

export const TEXT_STYLES: BlockCommand[] = [
  {
    name: t.doc.paragraph,
    search: 'paragraph text doan van',
    icon: Pilcrow,
    isActive: (editor) => editor.isActive('paragraph'),
    run: (editor) => editor.chain().focus().setParagraph().run(),
  },
  heading(2, Heading2),
  heading(3, Heading3),
  heading(4, Heading4),
];

export const LISTS: BlockCommand[] = [
  {
    name: t.doc.bulletList,
    search: 'bullet list danh sach',
    icon: List,
    isActive: (editor) => editor.isActive('bulletList'),
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    name: t.doc.orderedList,
    search: 'ordered numbered list danh sach so',
    icon: ListOrdered,
    isActive: (editor) => editor.isActive('orderedList'),
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    name: t.doc.taskList,
    search: 'task todo checklist viec can lam',
    icon: ListChecks,
    isActive: (editor) => editor.isActive('taskList'),
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
];

/** `openImages` shows the media library, which lives outside the editor. */
export const insertBlocks = (openImages: () => void): BlockCommand[] => [
  { name: t.doc.image, search: 'image photo hinh anh', icon: Image, run: openImages },
  {
    name: t.doc.callout,
    search: 'callout note panel khung ghi chu',
    icon: Info,
    isActive: (editor) => editor.isActive('callout'),
    run: (editor) => editor.chain().focus().toggleCallout('info').run(),
  },
  {
    name: t.doc.codeBlock,
    search: 'code block khoi ma',
    icon: Code,
    isActive: (editor) => editor.isActive('codeBlock'),
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    name: t.doc.table,
    search: 'table bang',
    icon: Table,
    isActive: (editor) => editor.isActive('table'),
    run: (editor) =>
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    name: t.doc.blockquote,
    search: 'quote trich dan',
    icon: Quote,
    isActive: (editor) => editor.isActive('blockquote'),
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    name: t.doc.horizontalRule,
    search: 'divider line duong ke ngang',
    icon: Minus,
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
];
