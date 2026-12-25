import { extname } from 'node:path';
import ts from 'typescript';

const DIRECTIVE =
  /^(?:\/\/|\/\*)\s*(?:biome-ignore \S+: \S|@vite-ignore)|^\/\/\/ <reference |^# v\d+(?:\.\d+)*$|^#!|^--> statement-breakpoint/;
const STRINGS = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
const SCRIPT_KINDS = {
  '.ts': ts.ScriptKind.TS,
  '.tsx': ts.ScriptKind.TSX,
  '.js': ts.ScriptKind.JS,
  '.mjs': ts.ScriptKind.JS,
};

const range = (start, value) => ({ start, end: start + value.length, text: value });

function matches(text, pattern, isComment) {
  return [...text.matchAll(pattern)]
    .filter(([value]) => isComment.test(value))
    .map((match) => range(match.index, match[0]));
}

function script(text, kind) {
  const file = ts.createSourceFile('file', text, ts.ScriptTarget.Latest, true, kind);
  const found = new Map();
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText || ts.isJSDoc(node)) return;
    const children = node.getChildren(file);
    if (children.length > 0) return children.forEach(visit);
    const trivia = text.slice(node.pos, node.getStart(file));
    for (const match of trivia.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g))
      found.set(node.pos + match.index, range(node.pos + match.index, match[0]));
  };
  visit(file);
  return [...found.values()];
}

const css = (text) => matches(text, new RegExp(`${STRINGS}|/\\*[\\s\\S]*?\\*/`, 'g'), /^\/\*/);
const jsonc = (text) =>
  matches(text, new RegExp(`${STRINGS}|/\\*[\\s\\S]*?\\*/|//[^\\n]*`, 'g'), /^\/[/*]/);
const hash = (text) => matches(text, new RegExp(`${STRINGS}|(?<=^|\\s)#[^\\n]*`, 'gm'), /^#/);
const sql = (text) => matches(text, /'(?:''|[^'])*'|--[^\n]*/g, /^--/);
const markup = (text) => matches(text, /<!--[\s\S]*?-->/g, /^</);

const shift = (list, offset) =>
  list.map((item) => ({ ...item, start: item.start + offset, end: item.end + offset }));

function astro(text) {
  const front = /^---\n([\s\S]*?)\n---/.exec(text);
  const found = front ? shift(script(front[1], ts.ScriptKind.TS), 4) : [];
  const from = front ? front[0].length : 0;
  const template = text
    .slice(from)
    .replace(/(<(style|script)\b[^>]*>)([\s\S]*?)(?=<\/\2>)/g, (_, open, tag, body, at) => {
      const list = tag === 'style' ? css(body) : script(body, ts.ScriptKind.TS);
      found.push(...shift(list, from + at + open.length));
      return open + ' '.repeat(body.length);
    });
  const inTemplate = new RegExp(
    `${STRINGS}|<!--[\\s\\S]*?-->|/\\*[\\s\\S]*?\\*/|(?<=^|\\s)//[^\\n]*`,
    'gm',
  );
  found.push(...shift(matches(template, inTemplate, /^(?:<!--|\/[/*])/), from));
  return found;
}

const READERS = {
  '.astro': astro,
  '.css': css,
  '.jsonc': jsonc,
  '.sql': sql,
  '.html': markup,
  '.svg': markup,
  '.yml': hash,
  '.yaml': hash,
  '.sh': hash,
  '.example': hash,
};

export function findComments(path, text) {
  const extension = extname(path);
  const kind = SCRIPT_KINDS[extension];
  const read = path.startsWith('.githooks/')
    ? hash
    : kind === undefined
      ? READERS[extension]
      : (source) => script(source, kind);
  return (read?.(text) ?? [])
    .filter((comment) => !DIRECTIVE.test(comment.text))
    .sort((a, b) => a.start - b.start);
}

export function stripComments(path, text) {
  let result = text;
  for (const { start, end } of findComments(path, text).reverse()) {
    let from = start;
    let to = end;
    const wrapped = /\{\s*$/.exec(result.slice(0, from));
    const closing = /^\s*\}/.exec(result.slice(to));
    if (/\.(?:tsx|astro)$/.test(path) && wrapped && closing && /^\/\*/.test(result.slice(from))) {
      from -= wrapped[0].length;
      to += closing[0].length;
    }
    const lineStart = result.lastIndexOf('\n', from - 1) + 1;
    const lineEnd = result.indexOf('\n', to);
    const rest = lineEnd === -1 ? result.length : lineEnd;
    const alone = !result.slice(lineStart, from).trim() && !result.slice(to, rest).trim();
    if (alone)
      result = result.slice(0, lineStart) + result.slice(Math.min(rest + 1, result.length));
    else if (!result.slice(to, rest).trim())
      result = result.slice(0, from).trimEnd() + result.slice(rest);
    else result = result.slice(0, from) + result.slice(to);
  }
  return result;
}
