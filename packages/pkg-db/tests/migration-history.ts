import { expect } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MIGRATIONS_TIER_10_UP } from './migration-history-tier10';

import { MIGRATIONS_TIER_0_TO_9 } from './migration-history-tier0-9';

// Tier 10 and above (stack part 2, slices S14 and later) is pinned in its own file to stay under the line limit.
export const EXPECTED_MIGRATIONS = [...MIGRATIONS_TIER_0_TO_9, ...MIGRATIONS_TIER_10_UP] as const;

const DEFAULT_MIGRATIONS_DIR = new URL('../prisma/migrations/', import.meta.url);

// Fails closed on missing or unexpected migration directories and on missing
// migration.sql files. Every pinned replay calls this first, including a
// focused test selection; no helper may silently skip or add a migration.
export function assertMigrationInventoryAt(dir: string | URL = DEFAULT_MIGRATIONS_DIR): void {
  const root = typeof dir === 'string' ? dir : fileURLToPath(dir);
  const actual = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  expect(actual).toEqual([...EXPECTED_MIGRATIONS].sort());
  for (const name of EXPECTED_MIGRATIONS) {
    if (!existsSync(`${root}/${name}/migration.sql`)) {
      throw new Error(`Missing migration.sql for pinned migration: ${name}`);
    }
  }
}

export function assertMigrationInventory(): void {
  assertMigrationInventoryAt(DEFAULT_MIGRATIONS_DIR);
}

export function historyThrough(name: string, dir?: string | URL): readonly string[] {
  assertMigrationInventoryAt(dir);
  const index = EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]);
  if (index < 0) throw new Error(`Unknown pinned migration cutoff: ${name}`);
  return EXPECTED_MIGRATIONS.slice(0, index + 1);
}

export async function migrationSql(name: string, dir?: string | URL): Promise<string> {
  assertMigrationInventoryAt(dir);
  if (!EXPECTED_MIGRATIONS.includes(name as (typeof EXPECTED_MIGRATIONS)[number])) {
    throw new Error(`Unexpected migration requested: ${name}`);
  }
  const root = dir
    ? typeof dir === 'string'
      ? dir
      : fileURLToPath(dir)
    : fileURLToPath(DEFAULT_MIGRATIONS_DIR);
  return Bun.file(`${root}/${name}/migration.sql`).text();
}
