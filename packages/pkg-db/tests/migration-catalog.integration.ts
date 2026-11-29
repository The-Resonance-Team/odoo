import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  checkMigrationDrift,
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { EXPECTED_MIGRATIONS } from './migration-history';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
});

afterAll(async () => {
  await stopMigrationFixture(grant);
});

test('all pinned migrations apply to the owned disposable PG19', async () => {
  expect((await catalog.appliedMigrations()).sort()).toEqual([...EXPECTED_MIGRATIONS].sort());
});

test('the additive migration is in sync with the Prisma schema', async () => {
  const result = await checkMigrationDrift(grant);
  expect(result.status).toBe(0);
  expect(result.output).not.toContain('Changed');
});

test('the catalog FK rejects a mapping to a missing plan row', async () => {
  expect(await catalog.probeForeignKey()).toBe('P2003');
  expect(await catalog.foreignKeyContract()).toMatchObject({
    targetTable: 'AnalyticPlan',
    onDelete: 'RESTRICT',
  });
});

test('a stopped grant can no longer perform catalog reads', async () => {
  const other = await createMigrationFixture();
  const otherCatalog = readMigrationCatalog(other);
  await stopMigrationFixture(other);
  await expect(otherCatalog.planCount()).rejects.toThrow();
});
