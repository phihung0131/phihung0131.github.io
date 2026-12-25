const DECISIONS_PATH = 'docs/DECISIONS.md';

const dependencies = (text) => {
  const { dependencies = {}, devDependencies = {} } = text ? JSON.parse(text) : {};
  return Object.keys({ ...dependencies, ...devDependencies });
};

export function checkHistory({ changes, read, readBefore }) {
  const problems = [];
  for (const { status, path } of changes) {
    if (/^backend\/migrations\/.*\.sql$/.test(path) && status !== 'A')
      problems.push({
        rule: 'migration-lock',
        path,
        line: 1,
        message: 'Migrations are never edited. Add a new one.',
      });
    if (path.endsWith('package.json') && status !== 'D') {
      const old = dependencies(readBefore(path));
      const reasons = read(DECISIONS_PATH) ?? '';
      for (const name of dependencies(read(path)))
        if (
          !old.includes(name) &&
          !name.startsWith('@portfolio/') &&
          !reasons.includes(`\`${name}\``)
        )
          problems.push({
            rule: 'new-dependency',
            path,
            line: 1,
            message: `Record why \`${name}\` is needed in ${DECISIONS_PATH}.`,
          });
    }
  }
  return problems;
}
