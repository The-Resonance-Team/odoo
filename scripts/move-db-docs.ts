import { existsSync, readFileSync } from 'node:fs';

// Temporary codemod: keep until this documentation move is merged.
const target = 'packages/pkg-db/docs';
const moves = [
  'docs/schema-actions-map.md',
  'docs/schema-attachment-map.md',
  'docs/schema-cron-map.md',
  'docs/schema-embedded-actions-defaults-map.md',
  'docs/schema-foundation-map.md',
  'docs/schema-mail-foundation-map.md',
  'docs/schema-product-map.md',
  'docs/schema-sales-team-map.md',
  'docs/schema-sequences-product-extensions-map.md',
  'docs/schema-stock-map.md',
  'docs/schema-technical-metadata-map.md',
  'docs/schema-ui-report-filter-export-map.md',
  'docs/schema-uom-map.md',
  'docs/schema-utm-map.md',
  'docs/community-schema-scope.md',
  'docs/odoo-reference-core.md',
  'docs/odoo-product-reference-pg17.md',
  'SCHEMA-INVENTORY.md',
];

// Expected old root-relative references in each input file. A missing entry
// means zero references. The inventory's 15 snapshot links are counted below.
const referenceCounts: Readonly<Record<string, number>> = {
  'docs/DIFF.md': 26,
  'docs/community-schema-scope.md': 19,
  'docs/schema-actions-map.md': 2,
  'docs/schema-foundation-map.md': 2,
  'docs/schema-mail-foundation-map.md': 1,
  'docs/schema-product-map.md': 2,
  'docs/schema-stock-map.md': 1,
  'docs/schema-technical-metadata-map.md': 1,
  'docs/schema-ui-report-filter-export-map.md': 1,
  'docs/schema-uom-map.md': 1,
};

const oldReference =
  /(?<!packages\/pkg-db\/)docs\/(schema-[\w-]+-map\.md|community-schema-scope\.md|odoo-reference-core\.md|odoo-product-reference-pg17\.md)/g;
const newReference =
  /packages\/pkg-db\/docs\/(schema-[\w-]+-map\.md|community-schema-scope\.md|odoo-reference-core\.md|odoo-product-reference-pg17\.md)/g;

function count(text: string, expression: RegExp): number {
  return [...text.matchAll(expression)].length;
}

function expectCount(actual: number, expected: number, label: string): void {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, found ${actual}`);
}

function destination(path: string): string {
  return `${target}/${path.split('/').at(-1)}`;
}

function rewritten(path: string, text: string): string {
  expectCount(count(text, oldReference), referenceCounts[path] ?? 0, path);
  let result = text.replace(oldReference, `${target}/$1`);
  if (path === 'docs/DIFF.md') {
    expectCount(text.split('`SCHEMA-INVENTORY.md`').length - 1, 1, `${path}: inventory`);
    result = result.replace('`SCHEMA-INVENTORY.md`', `\`${target}/SCHEMA-INVENTORY.md\``);
  }
  if (path === 'SCHEMA-INVENTORY.md') {
    expectCount(text.split('](schema/snapshots/').length - 1, 15, `${path}: snapshot links`);
    result = result.replaceAll('](schema/snapshots/', '](../../../schema/snapshots/');
  }
  return result;
}

function patchFor(path: string, before: string, after: string): string[] {
  const lines = [`*** Update File: ${path}`];
  if (moves.includes(path)) lines.push(`*** Move to: ${destination(path)}`);
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  expectCount(newLines.length, oldLines.length, `${path}: lines`);
  const edits: string[] = [];
  oldLines.forEach((line, index) => {
    if (line !== newLines[index]) edits.push('@@', `-${line}`, `+${newLines[index]}`);
  });
  return [...lines, ...(edits.length ? edits : ['@@', ` ${oldLines[0]}`])];
}

function plan(): string[] {
  const patches = ['*** Begin Patch'];
  for (const path of [...moves, 'docs/DIFF.md']) {
    if (!existsSync(path)) throw new Error(`Missing source: ${path}`);
    if (moves.includes(path) && existsSync(destination(path))) {
      throw new Error(`Destination already exists: ${destination(path)}`);
    }
    const before = readFileSync(path, 'utf8');
    patches.push(...patchFor(path, before, rewritten(path, before)));
  }
  return [...patches, '*** End Patch'];
}

function check(): void {
  for (const path of [...moves, 'docs/DIFF.md']) {
    const current = moves.includes(path) ? destination(path) : path;
    if (!existsSync(current)) throw new Error(`Missing destination: ${current}`);
    if (path !== 'SCHEMA-INVENTORY.md' && moves.includes(path) && existsSync(path)) {
      throw new Error(`Old source still exists: ${path}`);
    }
    const text = readFileSync(current, 'utf8');
    expectCount(count(text, oldReference), 0, `${current}: old references`);
    expectCount(
      count(text, newReference),
      referenceCounts[path] ?? 0,
      `${current}: new references`,
    );
    if (path === 'SCHEMA-INVENTORY.md') {
      expectCount(text.split('](../../../schema/snapshots/').length - 1, 15, 'snapshot links');
    }
  }
}

const mode = process.argv[2];
if (mode === '--dry-run') {
  plan();
  process.stdout.write(`Validated ${moves.length} moves and their references.\n`);
} else if (mode === '--patch') {
  process.stdout.write(`${plan().join('\n')}\n`);
} else if (mode === '--check') {
  check();
  process.stdout.write(`Checked ${moves.length} moved files and their references.\n`);
} else {
  throw new Error('Use --dry-run, --patch, or --check');
}
