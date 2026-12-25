import type { DocNode } from '@portfolio/contract';
import type { ReactNode } from 'react';
import { mediaUrl } from '@/lib/api';

/** Read-only rendering of a stored document, made of elements only and never of HTML text. */
export const DocView = ({ doc }: { doc: DocNode }) => (
  <div className="doc">{renderChildren(doc)}</div>
);

const renderChildren = (node: DocNode): ReactNode =>
  // biome-ignore lint/suspicious/noArrayIndexKey: the document is static, so its index identifies a node
  node.content?.map((child, index) => <DocElement key={`${index}-${child.type}`} node={child} />);

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

function DocElement({ node }: { node: DocNode }): ReactNode {
  const children = renderChildren(node);
  const { attrs = {} } = node;
  switch (node.type) {
    case 'text':
      return <MarkedText node={node} />;
    case 'paragraph':
      return <p>{children ?? <br />}</p>;
    case 'heading': {
      const Heading = HEADINGS[attrs.level as keyof typeof HEADINGS] ?? 'h4';
      return <Heading>{children}</Heading>;
    }
    case 'bulletList':
      return <ul>{children}</ul>;
    case 'orderedList':
      return <ol start={Number(attrs.start)}>{children}</ol>;
    case 'listItem':
      return <li>{children}</li>;
    case 'taskList':
      return <ul data-type="taskList">{children}</ul>;
    case 'taskItem':
      return (
        <li>
          <label>
            <input type="checkbox" checked={attrs.checked === true} disabled />
          </label>
          <div>{children}</div>
        </li>
      );
    case 'blockquote':
      return <blockquote>{children}</blockquote>;
    case 'codeBlock':
      return (
        <pre>
          <code>{children}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr />;
    case 'hardBreak':
      return <br />;
    case 'image':
      return (
        <figure>
          <img src={mediaUrl(String(attrs.mediaId))} alt={String(attrs.alt)} />
          {attrs.caption && <figcaption>{attrs.caption}</figcaption>}
        </figure>
      );
    case 'callout':
      return <div data-callout={attrs.tone}>{children}</div>;
    case 'table':
      return (
        <div className="tableWrapper">
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr>{children}</tr>;
    case 'tableHeader':
      return (
        <th colSpan={Number(attrs.colspan)} rowSpan={Number(attrs.rowspan)}>
          {children}
        </th>
      );
    case 'tableCell':
      return (
        <td colSpan={Number(attrs.colspan)} rowSpan={Number(attrs.rowspan)}>
          {children}
        </td>
      );
    default:
      return children;
  }
}

const MARK_TAGS = {
  bold: 'strong',
  italic: 'em',
  strike: 's',
  underline: 'u',
  code: 'code',
} as const;

const MarkedText = ({ node }: { node: DocNode }) =>
  (node.marks ?? []).reduce<ReactNode>((inner, mark) => {
    if (mark.type === 'link')
      return (
        <a href={mark.attrs?.href} target="_blank" rel="noreferrer">
          {inner}
        </a>
      );
    const Tag = MARK_TAGS[mark.type];
    // biome-ignore lint/correctness/useJsxKeyInIterable: marks are nested, not listed
    return <Tag>{inner}</Tag>;
  }, node.text);
