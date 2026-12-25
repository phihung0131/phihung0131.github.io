import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { checkRepository, format, ROOT } from './check.mjs';
import { checkCode } from './code.mjs';

const BYPASS =
  /--no-verify|core\.hooksPath|\bgit\b[^\n;&|]*\bcommit\b[^\n;&|]*\s-[a-z]*n[a-z]*\b|\bgit\b[^\n;&|]*\bpush\b[^\n;&|]*(?:--force|\s-f\b)/;
const GUARDED =
  /tools\/rules|\.githooks|\.claude\/settings|docs\/rules|\.github\/workflows|biome\.json/;
const WRITES =
  /(?:^|[\s;&|])(?:rm|mv|cp|tee|truncate|dd|patch|sed\s+-i|perl\s+-\S*i|git\s+(?:checkout|restore|apply|rm|mv))\b|>/;

const stop = (message) => {
  console.error(message);
  process.exit(2);
};

const decide = (permissionDecision, permissionDecisionReason) =>
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision,
        permissionDecisionReason,
      },
    }),
  );

export function judgeCommand(command) {
  if (BYPASS.test(command)) return 'deny';
  if (GUARDED.test(command) && WRITES.test(command)) return 'ask';
  return null;
}

export function judgePath(path) {
  return GUARDED.test(path) ? 'ask' : null;
}

const EVENTS = {
  before({ tool_input: { command, file_path } }) {
    const verdict = command === undefined ? judgePath(file_path ?? '') : judgeCommand(command);
    if (verdict === 'deny')
      decide('deny', 'Project rules: checks are never skipped and history is never forced.');
    if (verdict === 'ask')
      decide('ask', 'This changes the project rules themselves. Only the owner can allow it.');
  },
  after({ tool_input: { file_path } }) {
    const path = relative(ROOT, file_path ?? '');
    if (!path || path.startsWith('..') || !existsSync(file_path)) return;
    const problems = checkCode(path, readFileSync(file_path, 'utf8'));
    if (problems.length > 0) stop(`Fix these rule violations now:\n${format(problems)}`);
  },
  finish({ stop_hook_active }) {
    if (stop_hook_active) return;
    const problems = checkRepository({});
    if (problems.length > 0)
      stop(
        `The work is not finished. Fix these rule violations:\n${format(problems.slice(0, 40))}`,
      );
  },
};

if (process.argv[1] === import.meta.filename)
  EVENTS[process.argv[2]](JSON.parse(readFileSync(0, 'utf8')));
