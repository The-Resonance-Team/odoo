import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  EXPECTED_MIGRATIONS,
  checkMigrationDrift,
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 60_000);

test('all pinned migrations apply to the owned disposable PG19', async () => {
  expect((await catalog.appliedMigrations()).sort()).toEqual([...EXPECTED_MIGRATIONS].sort());
});

test('the additive migration is in sync with the Prisma schema', async () => {
  const result = await checkMigrationDrift(grant);
  expect(result.status).toBe(0);
  expect(result.output).not.toContain('Changed');
}, 60_000);

test('the catalog FK rejects a mapping to a missing plan row', async () => {
  expect(await catalog.probeForeignKey()).toBe('P2003');
  expect(await catalog.foreignKeyContract()).toMatchObject({
    targetTable: 'AnalyticPlan',
    onDelete: 'RESTRICT',
  });
});

test('plan parents use a restrictive FK to another analytic plan', async () => {
  expect(await catalog.planHierarchyContract()).toEqual({
    targetTable: 'AnalyticPlan',
    onDelete: 'RESTRICT',
  });
  expect(await catalog.probePlanParentForeignKey()).toBe('P2003');
});

test('a stopped grant can no longer perform catalog reads', async () => {
  const other = await createMigrationFixture();
  const otherCatalog = readMigrationCatalog(other);
  await stopMigrationFixture(other);
  await expect(otherCatalog.planCount()).rejects.toThrow();
}, 60_000);
