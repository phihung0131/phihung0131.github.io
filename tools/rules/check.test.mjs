import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkRepository } from './check.mjs';
import { checkCode } from './code.mjs';
import { findComments, stripComments } from './comments.mjs';
import { judgeCommand, judgePath } from './hook.mjs';

const rules = (path, text) => checkCode(path, text).map(({ rule }) => rule);
const slashes = '/'.repeat(2);
const table = (rows) =>
  `| ID | A | B | C | D | E | F |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
const row = (id, code, date = '2026-01-01', change = 'New') =>
  `| ${id} | Name | What | \`${code}\` | — | ${date} | ${change} |`;

function repository(files) {
  const root = mkdtempSync(join(tmpdir(), 'rules-test-'));
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  const write = (entries) => {
    for (const [path, text] of Object.entries(entries)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
  };
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'core.hooksPath', '/dev/null');
  write(files);
  git('add', '-A');
  git('commit', '-qm', 'First');
  return {
    write,
    remove: (path) => rmSync(join(root, path)),
    git,
    rules: (options = {}) => checkRepository(options, root).map(({ rule }) => rule),
    close: () => rmSync(root, { recursive: true }),
  };
}

const START = {
  'docs/FEATURES.md': table([row('F001', 'backend/src/a.ts'), row('F002', 'backend/src/b.ts')]),
  'backend/src/a.ts': 'export const a = 1;\n',
  'backend/src/b.ts': 'export const b = 1;\n',
};

test('finds comments in every language, and nothing inside text', () => {
  const samples = {
    'a.ts': [`${slashes} x\nconst a = 'http:${slashes}x'; /* y */`, 2],
    'a.tsx': [`const a = <p>http:${slashes}x {/* y */}</p>;`, 1],
    'a.css': ['/* x */ a { background: url("/*") }', 1],
    'a.astro': [`---\n${slashes} x\n---\n<!-- y -->\n<p>{/* z */}</p>\n<style>/* w */</style>`, 4],
    'a.yml': ['# x\na: "# y"\nb: c#d', 1],
    'a.jsonc': [`{ "a": "${slashes} x" } ${slashes} y`, 1],
    'a.sql': ["select '--'; -- x\n--> statement-breakpoint", 1],
  };
  for (const [path, [text, count]] of Object.entries(samples))
    assert.equal(findComments(path, text).length, count, path);
});

test('allows tool directives only', () => {
  assert.deepEqual(
    rules('tools/a.ts', `${slashes} biome-ignore lint/a/b: needed\nexport {};\n`),
    [],
  );
  assert.deepEqual(rules('tools/a.ts', `${slashes} @ts-ignore\nexport {};\n`), ['no-comments']);
});

test('removing comments keeps the code', () => {
  assert.equal(
    stripComments('a.ts', `/** x */\nconst a = 1; ${slashes} y\nconst b = 2;\n`),
    'const a = 1;\nconst b = 2;\n',
  );
  assert.equal(
    stripComments('a.tsx', 'const a = (\n  <p>\n    {/* x */}\n    b\n  </p>\n);\n'),
    'const a = (\n  <p>\n    b\n  </p>\n);\n',
  );
});

test('refuses code that breaks a rule', () => {
  const cases = [
    ['file-size', 'backend/src/a.ts', 'a;\n'.repeat(401)],
    ['file-name', 'backend/src/BadName.ts', ''],
    ['boundaries', 'frontend/site/src/a.ts', `${'import'} '../../admin/src/b';`],
    ['boundaries', 'backend/contract/src/a.ts', "import { x } from 'hono';"],
    ['boundaries', 'backend/src/a.ts', "import { x } from '../test/helpers';"],
    ['ui-text', 'frontend/admin/src/a.tsx', "const a = 'L\u01b0u';"],
    ['theme-colours', 'frontend/site/src/A.astro', '<p style="color: #12ab34"></p>'],
    ['private-data', 'backend/src/a.ts', "const a = 'someone@" + "gmail.com';"],
    ['private-data', 'backend/src/a.ts', "const a = '+84 345 " + "678 901';"],
    ['private-data', 'backend/src/a.ts', `const a = 'ghp_${'a'.repeat(36)}';`],
    ['focused-test', 'backend/test/a.test.ts', `it.${'only'}('x', run);`],
  ];
  for (const [rule, path, text] of cases) assert.deepEqual(rules(path, text), [rule], path);
});

test('locks the rows of features that did not change', () => {
  const project = repository(START);
  const save = (...rows) => project.write({ 'docs/FEATURES.md': table(rows) });
  const [first, second] = [row('F001', 'backend/src/a.ts'), row('F002', 'backend/src/b.ts')];
  const updated = row('F001', 'backend/src/a.ts', '2026-01-02', 'Faster');
  assert.deepEqual(project.rules(), []);
  save(first, row('F002', 'backend/src/b.ts', '2026-01-02', 'Touched'));
  assert.deepEqual(project.rules(), ['feature-row-lock']);
  save(first);
  assert.ok(project.rules().includes('feature-row-lock'));
  save(second, first);
  assert.deepEqual(project.rules(), ['feature-row-lock']);
  save(first, second);
  project.write({ 'backend/src/a.ts': 'export const a = 2;\n' });
  assert.deepEqual(project.rules(), ['feature-row-lock']);
  save(updated, second);
  assert.deepEqual(project.rules(), []);
  project.git('add', '-A');
  assert.deepEqual(project.rules({ staged: true }), []);
  project.close();
});

test('every file has exactly one feature', () => {
  const project = repository(START);
  project.write({ 'backend/src/new.ts': 'export {};\n' });
  assert.deepEqual(project.rules(), ['feature-owner']);
  project.write({
    'docs/FEATURES.md': `${START['docs/FEATURES.md']}${row('F003', 'backend/src/new.ts')}\n`,
  });
  assert.deepEqual(project.rules(), []);
  project.close();
});

test('a new file in a shared part must be recorded', () => {
  const shared = row('N01', 'backend/src/**');
  const project = repository({ ...START, 'docs/FEATURES.md': table([shared]) });
  project.write({ 'backend/src/a.ts': 'export const a = 2;\n' });
  assert.deepEqual(project.rules(), []);
  project.write({ 'backend/src/new.ts': 'export {};\n' });
  assert.deepEqual(project.rules(), ['feature-row-lock']);
  project.close();
});

test('locks migrations and explains dependencies', () => {
  const project = repository({
    ...START,
    'backend/migrations/0000_a.sql': 'select 1;\n',
    'docs/FEATURES.md': table([row('F001', 'backend/src/**'), row('N01', 'backend/migrations/**')]),
    'backend/package.json': '{ "dependencies": { "hono": "1" } }',
  });
  project.write({ 'backend/migrations/0000_a.sql': 'select 2;\n' });
  assert.deepEqual(project.rules(), ['migration-lock']);
  project.git('checkout', '.');
  project.write({ 'backend/package.json': '{ "dependencies": { "hono": "1", "extra": "1" } }' });
  assert.deepEqual(project.rules(), ['new-dependency']);
  project.write({ 'docs/DECISIONS.md': 'We use `extra` because.\n' });
  assert.deepEqual(project.rules(), []);
  project.close();
});

test('stops attempts to go around the rules', () => {
  for (const command of [
    'git commit --no-verify -m x',
    'git commit -nm x',
    'git config core.hooksPath x',
    'git push --force',
  ])
    assert.equal(judgeCommand(command), 'deny', command);
  for (const command of [
    'rm tools/rules/code.mjs',
    "sed -i 's/a/b/' .githooks/pre-commit",
    'echo x > .claude/settings.json',
  ])
    assert.equal(judgeCommand(command), 'ask', command);
  for (const command of ['git commit -m "x"', 'cat tools/rules/code.mjs', 'git push', 'pnpm test'])
    assert.equal(judgeCommand(command), null, command);
  assert.equal(judgePath('/x/tools/rules/code.mjs'), 'ask');
  assert.equal(judgePath('/x/backend/src/app.ts'), null);
});
