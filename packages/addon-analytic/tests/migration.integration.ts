import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationValidationError,
  MigrationVerificationRequiredError,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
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

test('the source plan name is persisted on the real plan row, not invented', async () => {
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'real-name',
        items: [planItem('42', 'Research and development')],
      },
    }),
  );
  const mapping = await catalog.mappingFor('legacy-1', '42');
  expect(mapping?.planId).toBe(result.mappings[0]?.planId);
  if (!mapping) throw new Error('mapping was not written');
  const plan = await catalog.planFor(mapping.planId);
  expect(plan?.name).toEqual({ en_US: 'Research and development' });
  expect(result.checkpoint).toEqual({
    scope: 'account.analytic.plan',
    batchKey: 'real-name',
  });
});

test('a rerun reuses the plan, mapping, and checkpoint', async () => {
  const batch = {
    scope: 'account.analytic.plan',
    batchKey: 'rerun',
    items: [planItem('77', 'Sales')],
  };
  const first = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  const second = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  expect(second.mappings[0]?.planId).toBe(first.mappings[0]?.planId);
  expect(second.mappings[0]?.created).toBe(false);
  expect(await catalog.mappingCount('77')).toBe(1);
  expect(await catalog.checkpointCount('rerun')).toBe(1);
});

test('a conflicting expected plan id fails closed', async () => {
  const seed = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'conflict-seed',
        items: [planItem('100', 'Seed')],
      },
    }),
  );
  const planId = seed.mappings[0]?.planId;
  if (planId === undefined) throw new Error('seed plan id missing');
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'conflict',
          items: [{ ...planItem('100', 'Seed'), expectedPlanId: planId + 1n }],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
});

test('equal record ids in two installations get different plan rows', async () => {
  const a = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: {
        installation: 'A',
        version: '20.0',
        addonProfile: 'base',
        scriptVersion: 'tracer-1',
      },
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'installation-a',
        items: [planItem('42', 'A plan')],
      },
    }),
  );
  const b = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: {
        installation: 'B',
        version: '20.0',
        addonProfile: 'base',
        scriptVersion: 'tracer-1',
      },
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'installation-b',
        items: [planItem('42', 'B plan')],
      },
    }),
  );
  expect(a.mappings[0]?.planId).not.toBe(b.mappings[0]?.planId);
});

test('changed versions on a new batch key require verification', async () => {
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source: {
          installation: 'legacy-1',
          version: '20.99',
          addonProfile: 'other',
          scriptVersion: 'tracer-99',
        },
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'new-key',
          items: [planItem('900', 'Changed')],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.mappingCount('900')).toBe(0);
});

test('a completed key replayed with different content is refused', async () => {
  const batch = {
    scope: 'account.analytic.plan',
    batchKey: 'content',
    items: [planItem('902', 'Original')],
  };
  await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: { ...batch, items: [planItem('903', 'Different')] },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationBatchChangedError);
  expect(await catalog.mappingCount('903')).toBe(0);
});

test('unsupported models and empty names fail closed; an unresolved parent is preserved', async () => {
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'bad-model',
          items: [{ model: 'res.partner', recordId: '1', sourcePlanName: 'x' }],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
  const missingParent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'bad-hierarchy-scope',
        batchKey: 'bad-hierarchy',
        items: [{ ...planItem('1', 'Child'), parentRef: 'root' }],
      },
    }),
  );
  expect(missingParent.checkpoint).toBeNull();
  expect(missingParent.blockedScopes).toEqual(['bad-hierarchy-scope']);
  expect(await catalog.evidenceFor('bad-hierarchy-scope')).toContainEqual({
    sourceValue: 'root',
  });
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'bad-name',
          items: [planItem('1', '  ')],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
});

test("a mixed existing/new batch uses each item's own source plan name", async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'mixed-seed',
        items: [planItem('M1', 'Alpha')],
      },
    }),
  );
  const mixed = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'account.analytic.plan',
        batchKey: 'mixed',
        items: [planItem('M1', 'Alpha'), planItem('M2', 'Beta')],
      },
    }),
  );
  const alpha = await catalog.mappingFor('legacy-1', 'M1');
  const beta = await catalog.mappingFor('legacy-1', 'M2');
  expect(beta?.planId).not.toBe(alpha?.planId);
  const betaId = beta?.planId;
  if (betaId === undefined) throw new Error('new plan mapping missing');
  expect((await catalog.planFor(betaId))?.name).toEqual({ en_US: 'Beta' });
  expect(mixed.mappings.map((item) => item.created)).toEqual([false, true]);
});

test('an expected id cannot claim a newly generated plan id by coincidence', async () => {
  const nextId = (await catalog.planCount()) + 1;
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source: {
          installation: 'coincidence',
          version: '20.0',
          addonProfile: 'base',
          scriptVersion: 't1',
        },
        batch: {
          scope: 'account.analytic.plan',
          batchKey: 'coincidence',
          items: [
            {
              ...planItem('N1', 'Never created'),
              expectedPlanId: BigInt(nextId),
            },
          ],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.mappingCount('N1')).toBe(0);
});

test('a changed source version cannot hide behind a new scope', async () => {
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source: {
          installation: 'legacy-1',
          version: '20.99',
          addonProfile: 'base',
          scriptVersion: 'tracer-1',
        },
        batch: {
          scope: 'different-scope',
          batchKey: 'new-scope',
          items: [planItem('S1', 'Should not be created')],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.mappingCount('S1')).toBe(0);
});
