// pkg-tax stays pure: no database, filesystem, network or clock, so API and browser can both use it.
// The check scans the package's own source files (not tests/) for forbidden imports and usages.
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const packageRoot = join(import.meta.dir, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return ['tests', 'node_modules'].includes(entry.name) ? [] : sourceFiles(path);
    }
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

const forbidden: [label: string, pattern: RegExp][] = [
  ['@prisma/* import', /from\s+['"]@prisma\//],
  ['node:* import', /from\s+['"]node:/],
  ['bare node builtin import', /from\s+['"](fs|path|http|https|net|child_process|crypto)['"]/],
  ['require()', /\brequire\s*\(/],
  ['dynamic import()', /\bimport\s*\(/],
  ['fetch', /\bfetch\s*\(/],
  ['Date.now', /\bDate\.now\b/],
  ['new Date', /\bnew\s+Date\b/],
  ['process', /\bprocess\./],
  ['Bun global', /\bBun\./],
  // Rounding must only go through floatRound from @odoo/pkg-currency/float-round.
  ['toFixed', /\.toFixed\s*\(/],
  ['Math.round', /\bMath\.round\b/],
  ['Number.EPSILON', /\bNumber\.EPSILON\b/],
  ['parseFloat', /\bparseFloat\s*\(/],
  ['Number() string round-trip', /\bNumber\s*\(/],
];

describe('pkg-tax has no I/O', () => {
  const files = sourceFiles(packageRoot);

  test('scans the entry point and lib files', () => {
    expect(files.length).toBeGreaterThanOrEqual(3);
  });

  for (const [label, pattern] of forbidden) {
    test(`no ${label}`, () => {
      const hits = files.filter((file) => pattern.test(readFileSync(file, 'utf8')));
      expect(hits).toEqual([]);
    });
  }
});
