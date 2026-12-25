import type { DocNode } from '@portfolio/contract';

const isDoc = (value: object): value is DocNode => 'type' in value && value.type === 'doc';

function docText(node: DocNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content ?? []).map(docText).join('');
  const isTextBlock = ['paragraph', 'heading', 'codeBlock'].includes(node.type);
  return isTextBlock ? `${inner}\n` : inner;
}

/** Everything the author typed, as readable text, so nothing is lost when a save is refused. */
export function toPlainText(data: object, labels: Record<string, string>): string {
  const write = (value: unknown): string => {
    if (Array.isArray(value))
      return value
        .map((item) => (typeof item === 'object' ? JSON.stringify(item) : item))
        .join(', ');
    if (typeof value === 'object' && value !== null)
      return isDoc(value)
        ? `\n${docText(value)}`
        : Object.entries(value)
            .map(([key, part]) => `[${key.toUpperCase()}] ${write(part)}`)
            .join('\n');
    return value === null ? '' : String(value);
  };
  return Object.entries(data)
    .map(([field, value]) => `${labels[field] ?? field}\n${write(value)}`)
    .join('\n\n');
}
