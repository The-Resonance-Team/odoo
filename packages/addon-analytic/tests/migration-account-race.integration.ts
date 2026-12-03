import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, planReq, seedPlan } from './account-helpers';
import { planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('a concurrent plan quarantine and account migration settle to no dependent checkpoint', async () => {
  const install = 'concurrent-race';
  await seedPlan(grant, catalog, install, 'P70', 'p70-plan');
  await seedPlan(grant, catalog, install, 'P71', 'p71-plan');
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a71',
      batchKey: 'a71',
      items: [acct('A71', 'Independent', 'P71')],
    }),
  );

  // Both public operations race under one installation lock. No assertion
  // below depends on which one acquires the lock first.
  await Promise.all([
    migrateAnalyticPlanBatch(
      grant,
      planReq(grant, install, 'p70-q', 'p70-q', [
        {
          ...planItem('P70', 'Quarantined'),
          unresolvedSourceValue: 'genuine-p70-evidence',
        },
      ]),
    ),
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, install, {
        scope: 'a70',
        batchKey: 'a70',
        items: [acct('A70', 'Dependent', 'P70')],
      }),
    ),
  ]);

  expect(await catalog.checkpointCount('a70')).toBe(0);
  expect(await catalog.checkpointCount('p70-q')).toBe(0);
  expect((await catalog.evidenceFor('p70-q')).map((row) => row.sourceValue)).toContain(
    'genuine-p70-evidence',
  );
  expect(await catalog.blockedScopesFor(install, 'account.analytic.plan', 'P70')).toContain('a70');
  expect(await catalog.checkpointCount('a71')).toBe(1);
  expect(await catalog.checkpointCount('plan-P71')).toBe(1);
  expect(await catalog.accountMappingCount('A71')).toBe(1);
});

test('checkpoint dependencies are read by the full installation/scope/batch key', async () => {
  const install = 'catalog-deps';
  const other = 'catalog-deps-other';
  await seedPlan(grant, catalog, install, 'P60', 'p60-scope');
  await seedPlan(grant, catalog, install, 'P61', 'p61-scope');
  await seedPlan(grant, catalog, other, 'P62', 'p62-scope');
  await [
    [install, 'scope-x', 'A60', 'P60'],
    [install, 'scope-y', 'A61', 'P61'],
    [other, 'scope-x', 'A62', 'P62'],
  ].reduce(async (previous, [target, scope, recordId, planRef]) => {
    await previous;
    const result = await migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, target, {
        scope,
        batchKey: 'shared-key',
        items: [acct(recordId, `${recordId} name`, planRef)],
      }),
    );
    expect(result.checkpoint).toEqual({ scope, batchKey: 'shared-key' });
  }, Promise.resolve());
  const deps = (owner: string, scope: string) =>
    catalog.checkpointDependenciesFor(owner, scope, 'shared-key');
  expect(await deps(install, 'scope-x')).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'P60',
  });
  expect(await deps(install, 'scope-x')).not.toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'P61',
  });
  expect(await deps(install, 'scope-y')).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'P61',
  });
  expect(await deps(other, 'scope-x')).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'P62',
  });
});
