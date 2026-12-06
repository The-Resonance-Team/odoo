import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test } from 'bun:test';

// Exercises the isolated schema gate inventory seam exactly as the gate
// invokes it: scripts/gate-inventory.ts run from a package root whose
// package.json carries the candidate test:integration script. Only the
// canonical glob form (with or without the pinned timeout pair) is
// accepted; every selective or unknown flag fails closed with no file
// list on stdout.
const SCRIPT = fileURLToPath(new URL('../scripts/gate-inventory.ts', import.meta.url));
const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));

let fixture: string | undefined;

afterEach(() => {
  if (fixture) rmSync(fixture, { recursive: true, force: true });
  fixture = undefined;
});

function runGateInventory(script: string): { status: number | null; stdout: string } {
  fixture = mkdtempSync(join(tmpdir(), 'gate-inventory-'));
  mkdirSync(join(fixture, 'tests'));
  writeFileSync(
    join(fixture, 'package.json'),
    JSON.stringify({ scripts: { 'test:integration': script } }),
  );
  for (const name of [
    'a.integration.ts',
    'b.integration.ts',
    'migration-catalog.integration.ts',
    'legacy-public-upgrade.integration.ts',
  ]) {
    writeFileSync(join(fixture, 'tests', name), '-- fixture\n');
  }
  const result = spawnSync(process.execPath, ['--no-env-file', SCRIPT], {
    cwd: fixture,
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout };
}

test('the canonical timeout and glob forms pass and select every non-excluded suite', () => {
  for (const script of [
    'bun test --check --timeout 30000 ./tests/*.integration.ts',
    'bun test --check ./tests/*.integration.ts',
  ]) {
    const { status, stdout } = runGateInventory(script);
    expect(status).toBe(0);
    expect(stdout.trim().split('\n').sort()).toEqual([
      './tests/a.integration.ts',
      './tests/b.integration.ts',
    ]);
  }
});

test('selective, unknown, and non-canonical scripts fail closed with no file list', () => {
  for (const script of [
    'bun test --check --timeout 30000 --only ./tests/*.integration.ts',
    'bun test --check --timeout 30000 --test-name-pattern=vat ./tests/*.integration.ts',
    'bun test --check --test-name-pattern vat ./tests/*.integration.ts',
    'bun test --check --coverage ./tests/*.integration.ts',
    'bun test --check --timeout=30000 ./tests/*.integration.ts',
    'bun test --check --timeout 12345 ./tests/*.integration.ts',
    'bun test --check --timeout ./tests/*.integration.ts',
    'bun test --timeout 30000 --check ./tests/*.integration.ts',
    'bun test ./tests/*.integration.ts',
    'bun test --check --timeout 30000 ./tests/a.integration.ts',
    'bun test --check --timeout 30000 ./tests/*.integration.ts ./tests/a.integration.ts',
  ]) {
    const { status, stdout } = runGateInventory(script);
    expect(status).not.toBe(0);
    expect(stdout.trim()).toBe('');
  }
});

test('the real package script selects exactly the non-excluded integration suites', () => {
  const result = spawnSync(process.execPath, ['--no-env-file', SCRIPT], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
  });
  expect(result.status).toBe(0);
  const selected = result.stdout.trim().split('\n').sort();
  const actual = readdirSync(join(PACKAGE_ROOT, 'tests'))
    .filter((name) => name.endsWith('.integration.ts'))
    .map((name) => `./tests/${name}`)
    .filter(
      (name) =>
        name !== './tests/migration-catalog.integration.ts' &&
        name !== './tests/legacy-public-upgrade.integration.ts',
    )
    .sort();
  expect(selected).toEqual(actual);
  expect(
    JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8')).scripts[
      'test:integration'
    ],
  ).toBe('bun test --check --timeout 30000 ./tests/*.integration.ts');
});
