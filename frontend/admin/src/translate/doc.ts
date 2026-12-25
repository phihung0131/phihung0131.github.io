import { type DocNode, TRANSLATE_LIMITS } from '@portfolio/contract';
import { hasWords, translateLine } from './text';
import type { Translate } from './translator';

const TAG = /<\/?\d+>/;
const ALT_LENGTH = 300;

/** A piece of a text block: words to translate, or something that must come back unchanged. */
type Run = { node: DocNode; text: string; fixed: boolean };

const isInline = (node: DocNode) => node.type === 'text' || node.type === 'hardBreak';

function toRuns(nodes: DocNode[]): Run[] {
  return nodes.flatMap((node): Run[] => {
    if (node.type !== 'text') return [{ node, text: '', fixed: true }];
    const text = node.text ?? '';
    if (node.marks?.some((mark) => mark.type === 'code')) return [{ node, text, fixed: true }];
    // Text that looks like one of our tags is kept as it is, so it cannot be taken for one.
    return text
      .split(/(<\/?\d+>)/)
      .filter(Boolean)
      .map((part) => ({ node, text: part, fixed: TAG.test(part) }));
  });
}

const isPlain = (run: Run) => !run.fixed && !run.node.marks?.length;

/** Runs with marks and fixed runs become numbered tags. The number is the place in the list. */
const toSegment = (runs: Run[]) =>
  runs
    .map((run, index) => {
      if (isPlain(run)) return run.text;
      return `<${index + 1}>${TAG.test(run.text) ? '' : run.text}</${index + 1}>`;
    })
    .join('');

const withText = (node: DocNode, text: string): DocNode[] => (text ? [{ ...node, text }] : []);

/** Returns null unless every tag came back exactly once and in one piece. */
function fromSegment(segment: string, runs: Run[]): DocNode[] | null {
  const open = new Set(runs.flatMap((run, index) => (isPlain(run) ? [] : [index])));
  const nodes: DocNode[] = [];
  const addPlain = (text: string) => {
    nodes.push(...withText({ type: 'text' }, text));
    return !TAG.test(text);
  };
  let end = 0;
  for (const match of segment.matchAll(/<(\d+)>(.*?)<\/\1>/gs)) {
    const [whole, number, text = ''] = match;
    const index = Number(number) - 1;
    const run = runs[index];
    if (!run || !open.delete(index) || !addPlain(segment.slice(end, match.index))) return null;
    if (run.fixed)
      nodes.push(run.node.type === 'text' ? { ...run.node, text: run.text } : run.node);
    else if (text.trim() && !TAG.test(text)) nodes.push(...withText(run.node, text));
    else return null;
    end = match.index + whole.length;
  }
  return addPlain(segment.slice(end)) && open.size === 0 ? nodes : null;
}

async function translateInline(nodes: DocNode[], translate: Translate): Promise<DocNode[]> {
  const runs = toRuns(nodes);
  if (!runs.some((run) => !run.fixed && hasWords(run.text))) return nodes;
  const segment = toSegment(runs);
  if (segment.length <= TRANSLATE_LIMITS.characters) {
    const translated = fromSegment((await translate(segment)).trim(), runs);
    if (translated) return translated;
  }
  // A lost tag would lose a link or some code. Piece by piece the marks are safe, although the
  // translation has less context.
  const pieces = runs.map(async ({ node, text, fixed }) => {
    if (node.type !== 'text') return [node];
    return withText(node, fixed ? text : await translateLine(text, translate));
  });
  return (await Promise.all(pieces)).flat();
}

/** The same document in the other language: only words change, never structure or code. */
export async function translateDoc(node: DocNode, translate: Translate): Promise<DocNode> {
  if (node.type === 'codeBlock') return node;
  if (node.type === 'image') {
    const line = async (value: unknown) =>
      (await translateLine(String(value ?? ''), translate)).slice(0, ALT_LENGTH);
    const [alt, caption] = await Promise.all([line(node.attrs?.alt), line(node.attrs?.caption)]);
    return { ...node, attrs: { ...node.attrs, alt, caption } };
  }
  if (!node.content) return node;
  const content = node.content.some(isInline)
    ? await translateInline(node.content, translate)
    : await Promise.all(node.content.map((child) => translateDoc(child, translate)));
  return { ...node, content };
}
