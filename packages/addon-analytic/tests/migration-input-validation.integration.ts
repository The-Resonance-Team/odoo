import { afterAll, beforeAll, expect, test } from 'bun:test';
import { MigrationValidationError } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import { fixtureRequest } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('an empty source record id is refused before any write', async () => {
  const plansBefore = await catalog.planCount();
  const mappingsBefore = await catalog.mappingCount();
  const checkpointsBefore = await catalog.checkpointCount();
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'bad-record-id',
          items: [
            {
              model: 'account.analytic.plan',
              recordId: '   ',
              sourcePlanName: 'Plan',
            },
          ],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
  expect(await catalog.planCount()).toBe(plansBefore);
  expect(await catalog.mappingCount()).toBe(mappingsBefore);
  expect(await catalog.checkpointCount()).toBe(checkpointsBefore);
});
