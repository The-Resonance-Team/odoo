import { afterAll, beforeAll, expect, test } from 'bun:test';
import { commitAnalyticPlanBatch } from '@odoo/pkg-db/migration';
import {
  createLegacyEvidenceFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createLegacyEvidenceFixture();
  catalog = readMigrationCatalog(grant);
});

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
});

test('an upgraded untyped row blocks public migration and invalidates the old checkpoint', async () => {
  expect(await catalog.evidenceDetailsFor('legacy-upgrade-scope')).toEqual([
    {
      sourceInstallation: 'legacy-upgrade',
      sourceModel: 'account.analytic.plan',
      sourceRecordId: 'legacy-plan',
      sourceKind: 'legacy-untyped',
      sourceValue: 'legacy-value',
    },
  ]);
  expect(await catalog.checkpointCount('legacy-upgrade-batch')).toBe(1);

  const result = await commitAnalyticPlanBatch(grant, {
    source: {
      installation: 'legacy-upgrade',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'tracer-1',
    },
    target: {
      mode: 'disposable-fixture',
      database: grant.database,
      runLabel: grant.runLabel,
    },
    batch: {
      scope: 'legacy-upgrade-scope',
      batchKey: 'legacy-upgrade-replay',
      items: [
        {
          model: 'account.analytic.plan',
          recordId: 'legacy-plan',
          sourcePlanName: 'Legacy plan',
        },
      ],
    },
  });

  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('legacy-upgrade-batch')).toBe(0);
  expect(await catalog.mappingFor('legacy-upgrade', 'legacy-plan')).toBeNull();
  expect(await catalog.evidenceFor('legacy-upgrade-scope')).toEqual([
    { sourceValue: 'legacy-value' },
  ]);
});
