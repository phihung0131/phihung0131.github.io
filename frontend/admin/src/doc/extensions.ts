import type { CALLOUT_TONES } from '@portfolio/contract';
import { Node } from '@tiptap/core';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { StarterKit } from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { mediaUrl } from '@/lib/api';
import { t } from '@/strings';

const lowlight = createLowlight(common);
export const CODE_LANGUAGES = lowlight.listLanguages().sort();

export type CalloutTone = (typeof CALLOUT_TONES)[number];

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: { toggleCallout: (tone: CalloutTone) => ReturnType };
    image: { insertImage: (attrs: { mediaId: string; alt: string }) => ReturnType };
  }
}

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes: () => ({
    tone: {
      default: 'info',
      parseHTML: (element) => element.getAttribute('data-callout'),
      renderHTML: ({ tone }) => ({ 'data-callout': tone }),
    },
  }),
  parseHTML: () => [{ tag: 'div[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
  addCommands() {
    return {
      toggleCallout:
        (tone) =>
        ({ commands, editor }) =>
          editor.isActive(this.name)
            ? commands.updateAttributes(this.name, { tone })
            : commands.wrapIn(this.name, { tone }),
    };
  },
});

/** Stores a media id. The address is built when the image is shown, and is never saved. */
const Image = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({
    mediaId: { default: null, parseHTML: (element) => element.getAttribute('data-media-id') },
    alt: {
      default: '',
      parseHTML: (element) => element.querySelector('img')?.getAttribute('alt') ?? '',
    },
    caption: {
      default: '',
      parseHTML: (element) => element.querySelector('figcaption')?.textContent ?? '',
    },
  }),
  parseHTML: () => [{ tag: 'figure[data-media-id]' }],
  renderHTML({ node }) {
    const { mediaId, alt, caption } = node.attrs;
    const image = ['img', { src: mediaUrl(mediaId), alt }] as const;
    return caption
      ? ['figure', { 'data-media-id': mediaId }, image, ['figcaption', {}, caption]]
      : ['figure', { 'data-media-id': mediaId }, image];
  },
  addCommands() {
    return {
      insertImage:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },
});

const spanAttributes = () => ({ colspan: { default: 1 }, rowspan: { default: 1 } });

export function createExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: { levels: [2, 3, 4] },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        protocols: ['mailto', 'tel'],
        HTMLAttributes: { target: null, rel: null },
      },
    }).extend({
      // Pasted level 1, 5 and 6 headings become the nearest level that a page may contain.
      addExtensions() {
        return (this.parent?.() ?? []).map((extension) =>
          extension.name === 'heading'
            ? extension.extend({
                parseHTML: () => [
                  { tag: 'h1', attrs: { level: 2 } },
                  { tag: 'h2', attrs: { level: 2 } },
                  { tag: 'h3', attrs: { level: 3 } },
                  { tag: 'h4', attrs: { level: 4 } },
                  { tag: 'h5', attrs: { level: 4 } },
                  { tag: 'h6', attrs: { level: 4 } },
                ],
              })
            : extension,
        );
      },
    }),
    CodeBlockLowlight.configure({ lowlight, enableTabIndentation: true, tabSize: 2 }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader.extend({ addAttributes: spanAttributes }),
    TableCell.extend({ addAttributes: spanAttributes }),
    Callout,
    Image,
    Placeholder.configure({ placeholder: t.doc.placeholder }),
  ];
}
