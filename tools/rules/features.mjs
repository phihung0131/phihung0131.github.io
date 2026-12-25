export const FEATURES_PATH = 'docs/FEATURES.md';
const COLUMNS = 7;
const NEEDS_OWNER = /^(?:backend|frontend|tools|\.github|\.githooks|\.claude)\//;
const NO_OWNER = /(?:^|\/)(?:package\.json|tsconfig\.json|biome\.json|\.gitignore)$/;

const toPattern = (glob) =>
  new RegExp(
    `^${glob
      .split(/(\*\*|\*)/)
      .map((part) =>
        part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('')}$`,
  );
const paths = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);

export function parseFeatures(text) {
  return text
    .split('\n')
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => /^\|\s*[FN]\d+/.test(line))
    .map(({ line, number }) => {
      const cells = line
        .slice(1, line.lastIndexOf('|'))
        .split('|')
        .map((cell) => cell.trim());
      const [id, , , code = '', tests = '', date = ''] = cells;
      return {
        id,
        line,
        number,
        date,
        cells,
        shared: id.startsWith('N'),
        code: paths(code),
        tests: paths(tests),
      };
    });
}

export function ownersOf(features, path) {
  const longest = (field) => {
    const matching = features.flatMap((feature) =>
      feature[field]
        .filter((glob) => toPattern(glob).test(path))
        .map((glob) => ({ feature, length: glob.replaceAll('*', '').length })),
    );
    const best = Math.max(0, ...matching.map(({ length }) => length));
    return matching.filter(({ length }) => length === best);
  };
  const [code, tests] = [longest('code'), longest('tests')];
  const isTest = (tests[0]?.length ?? 0) > (code[0]?.length ?? 0);
  return { isTest, rows: (isTest ? tests : code).map(({ feature }) => feature) };
}

export const needsOwner = (path) => NEEDS_OWNER.test(path) && !NO_OWNER.test(path);

export function checkFeatures({ text, files, today }) {
  const features = parseFeatures(text);
  const problems = [];
  const report = (rule, line, message) =>
    problems.push({ rule, path: FEATURES_PATH, line, message });
  const seen = new Set();
  for (const feature of features) {
    if (seen.has(feature.id))
      report('feature-table', feature.number, `${feature.id} is used twice.`);
    seen.add(feature.id);
    if (feature.cells.length !== COLUMNS || feature.cells.some((cell) => !cell))
      report('feature-table', feature.number, `${feature.id} needs ${COLUMNS} filled columns.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(feature.date) || feature.date > today)
      report(
        'feature-table',
        feature.number,
        `${feature.id} needs a date that is not in the future.`,
      );
    for (const glob of [...feature.code, ...feature.tests])
      if (!files.some((file) => toPattern(glob).test(file)))
        report(
          'feature-table',
          feature.number,
          `${feature.id} names ${glob}, which does not exist.`,
        );
  }
  for (const path of files.filter(needsOwner)) {
    const { isTest, rows } = ownersOf(features, path);
    const ids = [...new Set(rows.map((feature) => feature.id))];
    if (ids.length === 0)
      problems.push({
        rule: 'feature-owner',
        path,
        line: 1,
        message: `No row of ${FEATURES_PATH} covers this file.`,
      });
    if (ids.length > 1 && !isTest)
      problems.push({
        rule: 'feature-owner',
        path,
        line: 1,
        message: `Covered by several rows: ${ids.join(', ')}.`,
      });
  }
  return problems;
}

export function checkFeatureChanges({ before, after, changes }) {
  const old = parseFeatures(before);
  const now = parseFeatures(after);
  const problems = [];
  const report = (line, message) =>
    problems.push({ rule: 'feature-row-lock', path: FEATURES_PATH, line, message });
  const touched = new Set();
  const required = new Set();
  for (const { status, path } of changes.filter((change) => needsOwner(change.path)))
    for (const { rows } of [ownersOf(old, path), ownersOf(now, path)])
      for (const { id, shared } of rows) {
        touched.add(id);
        if (rows.length === 1 && (!shared || status === 'A')) required.add(id);
      }
  const kept = now.filter((row) => old.some(({ id }) => id === row.id)).map(({ id }) => id);
  const original = old.map(({ id }) => id);
  for (const id of original)
    if (!kept.includes(id))
      report(1, `${id} was removed. Rows stay for ever: write "Đã gỡ" instead.`);
  if (kept.join() !== original.filter((id) => kept.includes(id)).join())
    report(1, 'The order of the rows changed. Add new rows at the end of their table.');
  for (const row of now) {
    const previous = old.find(({ id }) => id === row.id);
    if (!previous) continue;
    const edited = previous.line !== row.line;
    if (edited && !touched.has(row.id))
      report(row.number, `${row.id} was edited, but none of its files changed. Restore this row.`);
    if (!edited && required.has(row.id))
      report(row.number, `Files of ${row.id} changed. Update its date and last change.`);
    if (edited && row.date < previous.date) report(row.number, `${row.id} went back in time.`);
  }
  return problems;
}
