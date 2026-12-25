import { CALLOUT_TONES, type DocNode, docHasContent, linkHrefSchema } from '@portfolio/contract';
import type { Strings } from '../i18n/strings';
import { docText, escapeHtml, slugify } from './text';

export type Heading = { id: string; text: string; level: number };
export type RenderOptions = {
  labels: Strings['doc'];
  /** Returns safe HTML, or an empty string when the image is unavailable. */
  image: (mediaId: string, alt: string) => string;
  /** Returns safe HTML for the inside of a code element. */
  highlight: (code: string, language: string | null) => string;
};

const MARK_TAGS = {
  bold: 'strong',
  italic: 'em',
  strike: 's',
  underline: 'u',
  code: 'code',
} as const;

function renderText(node: DocNode): string {
  return (node.marks ?? []).reduceRight(
    (html, mark) => {
      if (mark.type !== 'link') return `<${MARK_TAGS[mark.type]}>${html}</${MARK_TAGS[mark.type]}>`;
      const href = linkHrefSchema.safeParse(mark.attrs?.href);
      if (!href.success) return html;
      return `<a href="${escapeHtml(href.data)}" rel="noopener noreferrer">${html}</a>`;
    },
    escapeHtml(node.text ?? ''),
  );
}

const span = (name: 'colspan' | 'rowspan', node: DocNode) => {
  const value = Number(node.attrs?.[name] ?? 1);
  return value > 1 ? ` ${name}="${value}"` : '';
};

/** Every string from the document is escaped here. No document value becomes a tag or class name. */
export function renderDoc(doc: DocNode, options: RenderOptions) {
  const { labels } = options;
  const headings: Heading[] = [];
  const usedIds = new Set<string>();

  const headingId = (text: string) => {
    const base = `h-${slugify(text) || 'section'}`;
    let id = base;
    for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
    usedIds.add(id);
    return id;
  };

  const children = (node: DocNode): string => (node.content ?? []).map(render).join('');

  function renderHeading(node: DocNode): string {
    const text = docText(node).trim();
    if (!text) return '';
    const level = Math.min(4, Math.max(2, Number(node.attrs?.level) || 2));
    const id = headingId(text);
    headings.push({ id, text, level });
    return `<h${level} id="${id}">${children(node)}</h${level}>`;
  }

  function renderCode(node: DocNode): string {
    const language = typeof node.attrs?.language === 'string' ? node.attrs.language : null;
    const code = (node.content ?? []).map((child) => child.text ?? '').join('');
    return (
      `<div class="code"><div class="code-bar"><span>${escapeHtml(language ?? labels.plainText)}</span>` +
      `<button type="button" class="code-copy js-only" data-copy-code>${escapeHtml(labels.copyCode)}</button></div>` +
      `<pre tabindex="0"><code>${options.highlight(code, language)}</code></pre></div>`
    );
  }

  function renderImage(node: DocNode): string {
    const picture = options.image(String(node.attrs?.mediaId), String(node.attrs?.alt ?? ''));
    if (!picture) return '';
    const caption = String(node.attrs?.caption ?? '').trim();
    return `<figure>${picture}${caption && `<figcaption>${escapeHtml(caption)}</figcaption>`}</figure>`;
  }

  function renderTable(node: DocNode): string {
    const rows = (node.content ?? []).map((row, index) => {
      const cells = (row.content ?? []).map((cell) => {
        const attributes = span('colspan', cell) + span('rowspan', cell);
        if (cell.type !== 'tableHeader') return `<td${attributes}>${children(cell)}</td>`;
        return `<th scope="${index === 0 ? 'col' : 'row'}"${attributes}>${children(cell)}</th>`;
      });
      return `<tr>${cells.join('')}</tr>`;
    });
    return `<div class="table" role="region" tabindex="0" aria-label="${escapeHtml(labels.table)}"><table>${rows.join('')}</table></div>`;
  }

  function renderTask(node: DocNode): string {
    const done = node.attrs?.checked === true;
    return (
      `<li data-done="${done}"><span class="visually-hidden">${escapeHtml(done ? labels.done : labels.todo)}: </span>` +
      `<div>${children(node)}</div></li>`
    );
  }

  function renderCallout(node: DocNode): string {
    const tone = CALLOUT_TONES.find((t) => t === node.attrs?.tone) ?? 'info';
    return `<div class="callout" role="note" data-tone="${tone}"><p class="callout-label">${escapeHtml(labels.tones[tone])}</p>${children(node)}</div>`;
  }

  function render(node: DocNode): string {
    switch (node.type) {
      case 'text':
        return renderText(node);
      case 'paragraph':
        return docHasContent(node) ? `<p>${children(node)}</p>` : '';
      case 'heading':
        return renderHeading(node);
      case 'bulletList':
        return `<ul>${children(node)}</ul>`;
      case 'orderedList': {
        const start = Number(node.attrs?.start ?? 1);
        return `<ol${start === 1 ? '' : ` start="${start}"`}>${children(node)}</ol>`;
      }
      case 'listItem':
        return `<li>${children(node)}</li>`;
      case 'taskList':
        return `<ul class="tasks">${children(node)}</ul>`;
      case 'taskItem':
        return renderTask(node);
      case 'blockquote':
        return `<blockquote>${children(node)}</blockquote>`;
      case 'codeBlock':
        return renderCode(node);
      case 'horizontalRule':
        return '<hr>';
      case 'hardBreak':
        return '<br>';
      case 'image':
        return renderImage(node);
      case 'callout':
        return renderCallout(node);
      case 'table':
        return renderTable(node);
      default:
        return children(node);
    }
  }

  return { html: render(doc), headings };
}

/** All nodes of one type, in document order. */
export function collectNodes(doc: DocNode, type: DocNode['type']): DocNode[] {
  const nested = (doc.content ?? []).flatMap((child) => collectNodes(child, type));
  return doc.type === type ? [doc, ...nested] : nested;
}
