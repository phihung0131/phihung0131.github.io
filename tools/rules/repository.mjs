import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const BINARY = /\.(?:png|jpe?g|webp|avif|woff2?|ico|pdf)$/;

export function openRepository(root, { staged = false, base = 'HEAD' } = {}) {
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 2 ** 28,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  const known = (ref) => {
    try {
      return git('rev-parse', '--verify', `${ref}^{commit}`).trim();
    } catch {
      return null;
    }
  };
  const from = known(base) ?? known('HEAD~1') ?? EMPTY_TREE;
  const folder = staged ? mkdtempSync(join(tmpdir(), 'rules-')) : root;
  if (staged) git('checkout-index', '--all', `--prefix=${folder}/`);

  const read = (path) => {
    const file = join(folder, path);
    return existsSync(file) && statSync(file).isFile() ? readFileSync(file, 'utf8') : null;
  };
  const list = (...args) =>
    git(...args, '-z')
      .split('\0')
      .filter(Boolean);
  const files = list(
    'ls-files',
    '--cached',
    ...(staged ? [] : ['--others', '--exclude-standard']),
  ).filter((path) => !BINARY.test(path) && existsSync(join(folder, path)));

  const diff = list('diff', '--name-status', '--no-renames', ...(staged ? ['--cached'] : []), from);
  const changes = [];
  for (let at = 0; at < diff.length; at += 2)
    changes.push({ status: diff[at], path: diff[at + 1] });
  if (!staged)
    for (const path of list('ls-files', '--others', '--exclude-standard'))
      changes.push({ status: 'A', path });

  return {
    files,
    changes,
    read,
    readBefore(path) {
      try {
        return git('show', `${from}:${path}`);
      } catch {
        return null;
      }
    },
    close: () => staged && rmSync(folder, { recursive: true }),
  };
}
