import { afterAll, beforeAll, expect, test } from 'bun:test';
import { MigrationConflictError } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  renewMigrationGrant,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import { fixtureRequest, planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('a failure after the first plan and mapping are written rolls all three back', async () => {
  const plansBefore = await catalog.planCount();
  const mappingsBefore = await catalog.mappingCount();
  const checkpointsBefore = await catalog.checkpointCount();
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'rollback-scope',
          batchKey: 'after-write',
          items: [
            planItem('800', 'First plan'),
            {
              ...planItem('800', 'Second plan'),
              expectedPlanId: 9_999_999_999n,
            },
          ],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.planCount()).toBe(plansBefore);
  expect(await catalog.mappingCount()).toBe(mappingsBefore);
  expect(await catalog.checkpointCount()).toBe(checkpointsBefore);
});

test('a renewed grant resumes a completed batch with reordered equivalent items', async () => {
  const batch = {
    scope: 'resume-scope',
    batchKey: 'resume-key',
    items: [planItem('910', 'First resume plan'), planItem('911', 'Second resume plan')],
  };
  const first = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  expect(first.mappings).toHaveLength(2);
  const renewed = await renewMigrationGrant(grant);
  const resumed = await migrateAnalyticPlanBatch(
    renewed,
    fixtureRequest(renewed, {
      batch: { ...batch, items: [batch.items[1], batch.items[0]] },
    }),
  );
  expect(resumed.mappings.map((item) => item.planId).sort()).toEqual(
    first.mappings.map((item) => item.planId).sort(),
  );
  expect(await catalog.mappingCount()).toBe(2);
  expect(await catalog.checkpointCount('resume-key')).toBe(1);
});

test('a forged renewed grant cannot be produced from public facts', async () => {
  await expect(
    renewMigrationGrant({ database: grant.database, runLabel: grant.runLabel }),
  ).rejects.toThrow();
});
