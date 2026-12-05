import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

const testsDirectory = new URL('./', import.meta.url);
const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { scripts: Record<string, string> };

test('test:integration uses the integration glob pattern', () => {
  const script = packageJson.scripts['test:integration'] ?? '';
  expect(script).toContain('--check');
  expect(script).toContain('./tests/*.integration.ts');
  expect(script).not.toMatch(/\.integration\.ts\s+.*\.integration\.ts/);

  const files = readdirSync(testsDirectory)
    .filter((name) => name.endsWith('.integration.ts'))
    .sort();
  expect(files.length).toBeGreaterThan(0);
});
