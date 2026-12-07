import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Fail-closed test inventory for scripts/isolated-schema-gate.sh.
//
// Only the canonical integration command is supported, in exactly two
// shapes (the timeout value is pinned, like the migration and suite counts
// in the gate):
//
//   bun test --check ./tests/*.integration.ts
//   bun test --check --timeout 30000 ./tests/*.integration.ts
//
// Any other flag (including selective filtering such as --only or
// --test-name-pattern), any other argument order, and any explicit file
// list is rejected. The gate then runs every integration suite except the
// two Docker-owning fixtures below, whose absence is itself an error.
const EXCLUDED = [
  './tests/migration-catalog.integration.ts',
  './tests/legacy-public-upgrade.integration.ts',
] as const;

export function selectedGateFiles(script: string, actual: readonly string[]): string[] {
  const parts = script.trim().split(/\s+/).filter(Boolean);
  const plain =
    parts.length === 4 &&
    parts[0] === 'bun' &&
    parts[1] === 'test' &&
    parts[2] === '--check' &&
    parts[3] === './tests/*.integration.ts';
  const withTimeout =
    parts.length === 6 &&
    parts[0] === 'bun' &&
    parts[1] === 'test' &&
    parts[2] === '--check' &&
    parts[3] === '--timeout' &&
    parts[4] === '30000' &&
    parts[5] === './tests/*.integration.ts';
  if (!plain && !withTimeout) {
    throw new Error('Unexpected test inventory.');
  }
  if (!EXCLUDED.every((name) => actual.includes(name))) {
    throw new Error('Owned fixture suite missing from inventory.');
  }
  return actual.filter((name) => !(EXCLUDED as readonly string[]).includes(name));
}

if (import.meta.main) {
  const root = process.cwd();
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const script = pkg.scripts?.['test:integration'] ?? '';
    const actual = readdirSync(join(root, 'tests'))
      .filter((name) => name.endsWith('.integration.ts'))
      .map((name) => `./tests/${name}`)
      .sort();
    process.stdout.write(`${selectedGateFiles(script, actual).join('\n')}\n`);
  } catch {
    process.stderr.write('Unexpected test inventory.\n');
    process.exit(1);
  }
}
