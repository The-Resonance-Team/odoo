import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

const testsDirectory = new URL('./', import.meta.url);
const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { scripts: Record<string, string> };

test('every *.integration.ts file is listed in the test:integration script', () => {
  const listed = new Set(
    (packageJson.scripts['test:integration'] ?? '')
      .split(/\s+/)
      .filter((part) => part.startsWith('./tests/'))
      .map((part) => part.slice('./tests/'.length)),
  );
  const files = readdirSync(testsDirectory)
    .filter((name) => name.endsWith('.integration.ts'))
    .sort();

  expect(files.filter((name) => !listed.has(name))).toEqual([]);
  expect([...listed].filter((name) => !files.includes(name))).toEqual([]);
});
