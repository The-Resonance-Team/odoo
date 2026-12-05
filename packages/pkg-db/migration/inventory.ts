import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { HISTORY_TIER_0_TO_9 } from './inventory-history';
import { HISTORY_TIER_10_UP } from './inventory-history-tier10';

export const EXPECTED_MIGRATIONS = Object.freeze([
  ...HISTORY_TIER_0_TO_9,
  ...HISTORY_TIER_10_UP,
] as const);

const DEFAULT_MIGRATIONS_DIR = new URL('../prisma/migrations/', import.meta.url);
const LEGACY_COUNT = 39;
const LEGACY_CHECKSUM = 'd97b20c27f8db303fa1e8a339259f261fe264fb630f6dd87b3047dd4562c5dbe';
const HISTORY_COUNT = 505;
const HISTORY_CHECKSUM = '6f4183806d309246f5bee4758289d1d12efcbdada5ce31c4b2caf51cf03edce9';

function verifyHistory(root: string, count: number, expected: string): void {
  const digest = createHash('sha256');
  for (const name of EXPECTED_MIGRATIONS.slice(0, count)) {
    const sql = readFileSync(`${root}/${name}/migration.sql`);
    const fileHash = createHash('sha256').update(sql).digest('hex');
    digest.update(`${name}:${fileHash}\n`);
  }
  if (EXPECTED_MIGRATIONS.length < count || digest.digest('hex') !== expected) {
    throw new Error('Migration history contents differ from pinned history');
  }
}

/** Verify copied legacy SQL before Prisma reads it from staging. */
export function assertStagedLegacyHistory(root: string): void {
  verifyHistory(root, LEGACY_COUNT, LEGACY_CHECKSUM);
}

// Fails closed on missing or unexpected migration directories and on missing
// migration.sql files. Every pinned replay calls this first, including a
// focused test selection; no helper may silently skip or add a migration.
export function assertMigrationInventoryAt(dir: string | URL = DEFAULT_MIGRATIONS_DIR): void {
  const root = typeof dir === 'string' ? dir : fileURLToPath(dir);
  const actual = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const expected = [...EXPECTED_MIGRATIONS].sort();
  if (actual.length !== expected.length || actual.some((name, index) => name !== expected[index])) {
    throw new Error('Migration inventory differs from pinned history');
  }
  for (const name of EXPECTED_MIGRATIONS) {
    if (!existsSync(`${root}/${name}/migration.sql`)) {
      throw new Error(`Missing migration.sql for pinned migration: ${name}`);
    }
  }
  verifyHistory(root, HISTORY_COUNT, HISTORY_CHECKSUM);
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
