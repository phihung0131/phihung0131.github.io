import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkCode } from './code.mjs';
import { stripComments } from './comments.mjs';
import { checkFeatureChanges, checkFeatures, FEATURES_PATH } from './features.mjs';
import { checkHistory } from './history.mjs';
import { openRepository } from './repository.mjs';

export const ROOT = join(import.meta.dirname, '../..');

export function checkRepository(options, root = ROOT) {
  const repository = openRepository(root, options);
  try {
    const { files, changes, read, readBefore } = repository;
    const text = read(FEATURES_PATH) ?? '';
    const before = readBefore(FEATURES_PATH);
    const today = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return [
      ...files.flatMap((path) => checkCode(path, read(path))),
      ...checkFeatures({ text, files, today }),
      ...(before ? checkFeatureChanges({ before, after: text, changes }) : []),
      ...checkHistory({ changes, read, readBefore }),
    ];
  } finally {
    repository.close();
  }
}

export const format = (problems) =>
  problems
    .map(({ rule, path, line, message }) => `${path}:${line} [${rule}] ${message}`)
    .join('\n');

function removeComments(prefixes) {
  const { files, read } = openRepository(ROOT);
  for (const path of files.filter((file) => prefixes.some((prefix) => file.startsWith(prefix)))) {
    const text = read(path);
    const clean = stripComments(path, text);
    if (clean !== text) writeFileSync(join(ROOT, path), clean);
  }
}

if (process.argv[1] === import.meta.filename) {
  const { values, positionals } = parseArgs({
    options: {
      staged: { type: 'boolean' },
      base: { type: 'string' },
      'remove-comments': { type: 'boolean' },
    },
    allowPositionals: true,
  });
  if (values['remove-comments']) removeComments(positionals.length > 0 ? positionals : ['']);
  else {
    const problems = checkRepository({ staged: values.staged, base: values.base || undefined });
    if (problems.length > 0) {
      console.error(
        `${format(problems)}\n\n${problems.length} rule violations. Rules: docs/rules/`,
      );
      process.exitCode = 1;
    } else console.log('All project rules pass.');
  }
}
