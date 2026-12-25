import { type DocNode, docSchema, EMPTY_DOC } from '@portfolio/contract';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { fromDoc, outline, toDoc } from '../src/doc/convert';
import { createExtensions } from '../src/doc/extensions';

const mediaId = '6f3f1f0e-2f43-4c12-9f0a-1c8b1f0c2a11';
const text = (value: string, marks?: DocNode['marks']): DocNode => ({
  type: 'text',
  text: value,
  ...(marks && { marks }),
});
const p = (...content: DocNode[]): DocNode => ({ type: 'paragraph', content });
const span = { colspan: 1, rowspan: 1 };

const everything: DocNode = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [text('Mạng')] },
    p(
      text('đậm', [{ type: 'bold' }, { type: 'italic' }]),
      { type: 'hardBreak' },
      text('link', [{ type: 'link', attrs: { href: 'https://example.com/a' } }]),
      text('code', [{ type: 'code' }]),
      text('u', [{ type: 'underline' }]),
      text('s', [{ type: 'strike' }]),
    ),
    { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('a'))] }] },
    {
      type: 'orderedList',
      attrs: { start: 3 },
      content: [{ type: 'listItem', content: [p(text('b'))] }],
    },
    {
      type: 'taskList',
      content: [{ type: 'taskItem', attrs: { checked: true }, content: [p(text('c'))] }],
    },
    { type: 'blockquote', content: [p(text('q'))] },
    { type: 'codeBlock', attrs: { language: 'bash' }, content: [text('ls -la\n  # x')] },
    { type: 'horizontalRule' },
    { type: 'image', attrs: { mediaId, alt: 'Sơ đồ', caption: 'Hình 1' } },
    { type: 'callout', attrs: { tone: 'danger' }, content: [p(text('!'))] },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            { type: 'tableHeader', attrs: { colspan: 2, rowspan: 1 }, content: [p(text('h'))] },
          ],
        },
        {
          type: 'tableRow',
          content: [
            { type: 'tableCell', attrs: span, content: [p(text('1'))] },
            { type: 'tableCell', attrs: span, content: [{ type: 'paragraph' }] },
          ],
        },
      ],
    },
    p(text('end')),
  ],
};

let editor: Editor | undefined;
const open = (content: DocNode | string) => {
  editor = new Editor({
    extensions: createExtensions(),
    content: typeof content === 'string' ? content : fromDoc(content),
    injectCSS: false,
  });
  return editor;
};
afterEach(() => editor?.destroy());

const expectValid = (doc: DocNode) => {
  const result = docSchema.safeParse(doc);
  expect(result.error?.issues ?? []).toEqual([]);
};

describe('document conversion', () => {
  it('returns every kind of node unchanged after a trip through the editor', () => {
    const result = toDoc(open(everything).getJSON());
    expect(result).toEqual(everything);
    expectValid(result);
  });

  it('turns an empty document into one empty paragraph and back', () => {
    expect(toDoc(open({ type: 'doc' }).getJSON())).toEqual(EMPTY_DOC);
  });

  it('drops the extra attributes that Tiptap adds', () => {
    const result = toDoc({
      type: 'doc',
      content: [
        {
          type: 'orderedList',
          attrs: { start: 1, type: 'a' },
          content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  attrs: { colspan: 1, rowspan: 1, colwidth: [120], align: 'left' },
                  content: [{ type: 'paragraph', attrs: { textAlign: 'left' } }],
                },
              ],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'x',
              marks: [
                {
                  type: 'link',
                  attrs: { href: 'https://example.com', target: '_blank', rel: 'x', class: null },
                },
              ],
            },
          ],
        },
      ],
    });
    expectValid(result);
    expect(JSON.stringify(result)).not.toMatch(/colwidth|align|target|rel|"type":"a"/i);
  });

  it('makes pasted HTML safe to store', () => {
    const result = toDoc(
      open(
        `<h1>Title</h1><p onclick="x()">a <a href="javascript:alert(1)">bad</a>
         <a href="mailto:owner@example.com" target="_blank">mail</a></p>
         <img src="https://example.com/x.png"><script>alert(1)</script>
         <figure data-media-id="not-an-id"><img src="x"></figure><h6>small</h6>`,
      ).getJSON(),
    );
    expectValid(result);
    const stored = JSON.stringify(result);
    expect(stored).not.toMatch(/javascript|example\.com\/x\.png|not-an-id/);
    expect(stored).toContain('mailto:owner@example.com');
    expect(result.content?.[0]).toMatchObject({ type: 'heading', attrs: { level: 2 } });
  });

  it('falls back to valid values for a language or a tone that is not allowed', () => {
    const result = toDoc({
      type: 'doc',
      content: [
        { type: 'codeBlock', attrs: { language: 'not valid!' } },
        { type: 'callout', attrs: { tone: 'pink' }, content: [{ type: 'paragraph' }] },
      ],
    });
    expectValid(result);
    expect(result.content?.map((node) => node.attrs)).toEqual([
      { language: null },
      { tone: 'info' },
    ]);
  });

  it('keeps the frame and the code but no prose in an outline', () => {
    const result = outline(everything);
    expectValid(result);
    expect(result.content?.map((node) => node.type)).toEqual(
      everything.content?.map((node) => node.type),
    );
    const stored = JSON.stringify(result);
    expect(stored).toContain('ls -la');
    expect(stored).not.toMatch(/Mạng|Sơ đồ|Hình 1/);
    expect(toDoc(open(result).getJSON())).toEqual(toDoc(result));
  });
});

it.each<DocNode>([
  { type: 'codeBlock', attrs: { language: 'bash' }, content: [text('ls')] },
  { type: 'image', attrs: { mediaId, alt: '', caption: '' } },
  { type: 'heading', attrs: { level: 2 }, content: [text('Cuối')] },
])('does not change when the cursor moves in a document that ends with $type', (last) => {
  const doc: DocNode = { type: 'doc', content: [p(text('a')), last] };
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: createExtensions(),
    content: fromDoc(doc),
    injectCSS: false,
  });
  editor.commands.setTextSelection(2);
  expect(toDoc(editor.getJSON())).toEqual(doc);
  editor.destroy();
});
