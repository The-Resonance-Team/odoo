import { afterEach, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  EXPECTED_MIGRATIONS,
  assertMigrationInventoryAt,
  historyThrough,
  migrationSql,
} from '@odoo/pkg-db/migration-fixture';

let fixture: string | undefined;

afterEach(() => {
  if (fixture) rmSync(fixture, { recursive: true, force: true });
  fixture = undefined;
});

function buildFixture(withFiles = true): string {
  fixture = mkdtempSync(join(tmpdir(), 'migration-history-guard-'));
  for (const name of EXPECTED_MIGRATIONS) {
    const dir = join(fixture, name);
    mkdirSync(dir);
    if (withFiles) writeFileSync(join(dir, 'migration.sql'), '-- fixture\nBEGIN;\nCOMMIT;\n');
  }
  return fixture;
}

test('migration inventory fails closed on a missing migration directory', async () => {
  const dir = buildFixture();
  rmSync(join(dir, EXPECTED_MIGRATIONS[2]), { recursive: true });
  expect(() => assertMigrationInventoryAt(dir)).toThrow();
  expect(() => historyThrough(EXPECTED_MIGRATIONS[0], dir)).toThrow();
  await expect(migrationSql(EXPECTED_MIGRATIONS[0], dir)).rejects.toThrow();
});

test('the public pinned inventory cannot be changed by a caller', () => {
  expect(Object.isFrozen(EXPECTED_MIGRATIONS)).toBe(true);
});

test('migration inventory fails closed on an unexpected migration directory', () => {
  const dir = buildFixture();
  mkdirSync(join(dir, '20990101000000_unexpected'));
  expect(() => assertMigrationInventoryAt(dir)).toThrow();
  expect(() => historyThrough(EXPECTED_MIGRATIONS[0], dir)).toThrow();
});

test('migration inventory rejects a replaced directory even when the count is unchanged', () => {
  const dir = buildFixture();
  renameSync(join(dir, EXPECTED_MIGRATIONS[0]), join(dir, `${EXPECTED_MIGRATIONS[0]}_replacement`));
  expect(() => assertMigrationInventoryAt(dir)).toThrow();
});

test('migration inventory fails closed on a missing migration.sql file', async () => {
  const dir = buildFixture();
  rmSync(join(dir, EXPECTED_MIGRATIONS[4], 'migration.sql'));
  expect(() => assertMigrationInventoryAt(dir)).toThrow(/Missing migration\.sql/);
  await expect(migrationSql(EXPECTED_MIGRATIONS[4], dir)).rejects.toThrow(/Missing migration\.sql/);
});

test('a complete fixture passes the inventory and pins the cutoff', async () => {
  const dir = buildFixture();
  assertMigrationInventoryAt(dir);
  expect(historyThrough(EXPECTED_MIGRATIONS[1], dir)).toHaveLength(2);
  expect(await migrationSql(EXPECTED_MIGRATIONS[0], dir)).toContain('BEGIN;');
});
