import { basename, dirname, extname, posix } from 'node:path';
import { findComments } from './comments.mjs';

const CODE = /\.(?:ts|tsx|astro|css|js|mjs)$/;
const TEST = /(?:^|\/)(?:test|tests|mock|fixtures|seed)\/|\.test\.mjs$/;
const TEXT_FILES = /^frontend\/(?:admin\/src\/strings|site\/src\/i18n\/strings)\.ts$/;
const ZONES = ['backend/contract', 'backend', 'frontend/admin', 'frontend/site', 'tools'];

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const zoneOf = (path) => ZONES.find((zone) => path.startsWith(`${zone}/`));

function* each(text, pattern) {
  for (const match of text.matchAll(pattern))
    yield { value: match[1] ?? match[0], line: lineOf(text, match.index) };
}

export const CODE_RULES = {
  *'no-comments'(path, text) {
    for (const comment of findComments(path, text))
      yield {
        line: lineOf(text, comment.start),
        message: `Comment "${comment.text.slice(0, 50).replaceAll('\n', ' ')}". Use a clear name, or record the reason in docs/DECISIONS.md.`,
      };
  },

  *'file-size'(path, text) {
    if (!CODE.test(path)) return;
    const limit = TEXT_FILES.test(path) ? 1000 : TEST.test(path) ? 700 : 400;
    const lines = text.split('\n').length;
    if (lines > limit)
      yield { line: limit, message: `${lines} lines, the limit is ${limit}. Split it by purpose.` };
  },

  *'file-name'(path) {
    if (!CODE.test(path) || path.startsWith('frontend/site/src/pages/')) return;
    const name = basename(path);
    const valid = name.endsWith('.astro')
      ? /^[A-Z][A-Za-z0-9]*\.astro$/
      : /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+)*\.[a-z]+$/;
    if (!valid.test(name))
      yield { line: 1, message: 'Use kebab-case, or PascalCase for an Astro component.' };
  },

  *boundaries(path, text) {
    const zone = zoneOf(path);
    if (!zone || !CODE.test(path) || extname(path) === '.css') return;
    const imports = /(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g;
    for (const { value, line } of each(text, imports)) {
      if (value.startsWith('.')) {
        const target = posix.join(dirname(path), value);
        if (zoneOf(`${target}/`) !== zone)
          yield { line, message: `"${value}" leaves ${zone}. Share through @portfolio/contract.` };
        else if (path.startsWith(`${zone}/src/`) && TEST.test(`${target}/`))
          yield { line, message: `Shipped code cannot use test or demo code: "${value}".` };
      } else if (value.startsWith('@portfolio/') && value !== '@portfolio/contract')
        yield { line, message: `Only @portfolio/contract is shared, not "${value}".` };
      else if (zone === 'backend/contract' && value !== 'zod' && path.includes('/src/'))
        yield { line, message: `The contract can use zod only, not "${value}".` };
    }
  },

  *'ui-text'(path, text) {
    if (!/^(?:frontend\/\w+|backend)\/src\/.*\.(?:ts|tsx|astro)$/.test(path)) return;
    if (TEXT_FILES.test(path)) return;
    for (const { value, line } of each(text, /[^\n]*[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9][^\n]*/g))
      yield { line, message: `Text belongs in the strings file: ${value.trim().slice(0, 60)}` };
  },

  *'theme-colours'(path, text) {
    if (!/\/src\/.*\.(?:tsx|astro)$/.test(path)) return;
    for (const { value, line } of each(text, /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/gi))
      yield { line, message: `Colour ${value} belongs to the theme tokens.` };
  },

  *'private-data'(path, text) {
    if (/pnpm-lock/.test(path)) return;
    const mail =
      /[\w.%+-]+@(?!example\.|users\.noreply)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|vn|net|org|io|dev)\b/gi;
    for (const { line } of each(text, mail)) yield { line, message: 'Real email address.' };
    for (const { line } of each(text, /(?:\+84[ .]?|\b0)(?!900)[35789]\d(?:[ .]?\d){7}\b/g))
      yield { line, message: 'Real phone number.' };
    const secret =
      /gh[pousr]_\w{30,}|github_pat_\w{30,}|GOCSPX-[\w-]{20,}|AIza[\w-]{30,}|sk-ant-[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/g;
    for (const { line } of each(text, secret)) yield { line, message: 'Secret in the repository.' };
  },

  *'focused-test'(path, text) {
    if (!/\.(?:test|spec)\.\w+$/.test(path)) return;
    for (const { line } of each(text, /\b(?:it|test|describe)\.only\s*\(/g))
      yield { line, message: 'A focused test hides all the others.' };
  },
};

export function checkCode(path, text) {
  return Object.entries(CODE_RULES).flatMap(([rule, run]) =>
    [...run(path, text)].map((problem) => ({ rule, path, ...problem })),
  );
}
