import { type DocNode, docSchema } from '@portfolio/contract';
import { expect, test } from 'vitest';
import {
  callout,
  code,
  doc,
  h,
  image,
  link,
  marked,
  ol,
  p,
  table,
  tasks,
  ul,
} from '../../fixtures/build';
import { pages } from '../../fixtures/pages';
import { useStrings } from '../../src/i18n/strings';
import { collectNodes, renderDoc } from '../../src/lib/render-doc';
import { escapeHtml } from '../../src/lib/text';

const options = {
  labels: useStrings('en').doc,
  image: (id: string, alt: string) => `<img data-id="${escapeHtml(id)}" alt="${escapeHtml(alt)}">`,
  highlight: escapeHtml,
};
const html = (...content: DocNode[]) => renderDoc(doc(...content), options).html;
const EVIL = `"><img src=x onerror=alert(1)><script>alert(1)</script>'`;

test('text, headings, captions, code and cells cannot create markup', () => {
  const result = html(
    p(EVIL, marked(EVIL, 'bold'), link(EVIL, 'https://example.com/')),
    h(2, EVIL),
    image('x', EVIL, EVIL),
    code('html', EVIL),
    callout('info', EVIL),
    table([EVIL], [EVIL]),
    tasks([true, EVIL]),
  );
  expect(result).not.toMatch(/<script|<img src|onerror=alert\(1\)>/);
  expect(result).toContain('&lt;script&gt;');
});

test.each([
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  ' javascript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:x',
  '//evil.example',
])('a link to %j keeps its text and loses its address', (href) => {
  expect(html(p(link('text', href)))).toBe('<p>text</p>');
});

test('a safe link is escaped and gets a safe rel', () => {
  expect(html(p(link('a', 'https://example.com/?a=1&b="x"')))).toMatch(
    /^<p><a href="https:\/\/example\.com\/\?a=1&amp;b=[^"]*" rel="noopener noreferrer">a<\/a><\/p>$/,
  );
});

test('attribute values outside the contract fall back to safe ones', () => {
  const node = (type: DocNode['type'], attrs: DocNode['attrs']): DocNode => ({
    type,
    attrs,
    content: [p('x')],
  });
  expect(html(node('callout', { tone: '" onclick="x' }))).toContain('data-tone="info"');
  expect(html(node('orderedList', { start: '1" onclick="x' }))).not.toContain('onclick');
  expect(html({ ...h(2, 'x'), attrs: { level: 99 } })).toContain('<h4');
  expect(html(code('"><b>', 'x'))).not.toContain('<b>');
});

test('heading ids are unique, ASCII and match the table of contents', () => {
  const { html: output, headings } = renderDoc(
    doc(h(2, 'Đo độ trễ'), h(3, 'Đo độ trễ'), h(2, '???')),
    options,
  );
  expect(headings.map((heading) => heading.id)).toEqual([
    'h-do-do-tre',
    'h-do-do-tre-2',
    'h-section',
  ]);
  for (const { id } of headings) expect(output).toContain(`id="${id}"`);
});

test('structure is preserved for lists, tables and tasks', () => {
  expect(html(ol(3, 'a', [p('b'), ul('c')]))).toBe(
    '<ol start="3"><li><p>a</p></li><li><p>b</p><ul><li><p>c</p></li></ul></li></ol>',
  );
  const output = html(table(['Head'], ['Cell']), tasks([true, 'a'], [false, 'b']));
  expect(output).toContain('<th scope="col"><p>Head</p></th>');
  expect(output).toContain('<td><p>Cell</p></td>');
  expect(output).toContain('Done: </span>');
  expect(output).toContain('To do: </span>');
});

test('an unavailable image leaves nothing behind', () => {
  expect(renderDoc(doc(image('x', '', 'caption')), { ...options, image: () => '' }).html).toBe('');
});

test('the demo pages are valid and cover every node type', () => {
  for (const { data } of pages)
    for (const body of Object.values(data.body))
      expect(docSchema.safeParse(body).success).toBe(true);
  const types = [
    'image',
    'callout',
    'table',
    'taskList',
    'codeBlock',
    'hardBreak',
    'horizontalRule',
  ];
  for (const type of types)
    expect(
      pages.some((page) => collectNodes(page.data.body.vi, type as DocNode['type']).length),
    ).toBe(true);
});
