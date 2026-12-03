import { createHash } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq } from './account-helpers';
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

test('empty unresolved evidence invalidates an earlier plan checkpoint', async () => {
  const item = planItem('empty-evidence', 'Plan');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'empty-seed', batchKey: 'empty-seed', items: [item] },
    }),
  );

  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'empty-attempt',
        batchKey: 'empty-attempt',
        items: [{ ...item, unresolvedSourceValue: '' }],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('empty-attempt')).toEqual([{ sourceValue: '' }]);
  expect(await catalog.checkpointCount('empty-seed')).toBe(0);
});

test('whitespace evidence invalidates an earlier account checkpoint', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'whitespace-root',
        batchKey: 'whitespace-root',
        items: [planItem('whitespace-root', 'Root')],
      },
    }),
  );
  const item = acct('whitespace-account', 'Account', 'whitespace-root');
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'legacy-1', {
      scope: 'whitespace-seed',
      batchKey: 'whitespace-seed',
      items: [item],
    }),
  );

  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'legacy-1', {
      scope: 'whitespace-attempt',
      batchKey: 'whitespace-attempt',
      items: [{ ...item, unresolvedSourceValue: ' \t' }],
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('whitespace-attempt')).toEqual([{ sourceValue: ' \t' }]);
  expect(await catalog.checkpointCount('whitespace-seed')).toBe(0);
});

test('distinct blank root assertions are retained even without a nonblank parent', async () => {
  const item = planItem('root-variants', 'Plan');
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'root-variants',
        batchKey: 'root-variants',
        items: [
          { ...item, parentRef: '' },
          { ...item, parentRef: ' ' },
        ],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('root-variants')).toEqual(
    expect.arrayContaining([{ sourceValue: '' }, { sourceValue: ' ' }]),
  );
  expect(await catalog.mappingFor('legacy-1', 'root-variants')).toBeNull();
});

function longValue(label: string): string {
  return Array.from({ length: 256 }, (_, index) =>
    createHash('sha256').update(`${label}-${index}`).digest('hex'),
  ).join('');
}

test('a long scope retains evidence and invalidates an earlier child checkpoint', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'scope-root',
        batchKey: 'scope-root',
        items: [planItem('scope-root', 'Root')],
      },
    }),
  );
  const child = {
    ...planItem('scope-child', 'Child'),
    parentRef: 'scope-root',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'scope-child', batchKey: 'scope-child', items: [child] },
    }),
  );
  const scope = longValue('long-scope');
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope,
        batchKey: 'long-scope-attempt',
        items: [{ ...child, parentRef: 'missing-parent' }],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor(scope)).toEqual([{ sourceValue: 'missing-parent' }]);
  expect(await catalog.checkpointCount('scope-child')).toBe(0);
});

test('a long child source identity is quarantined without changing its bytes', async () => {
  const recordId = longValue('long-child-id');
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'long-child-id',
        batchKey: 'long-child-id',
        items: [{ ...planItem(recordId, 'Child'), parentRef: 'missing-parent' }],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceDetailsFor('long-child-id')).toMatchObject([
    { sourceRecordId: recordId, sourceValue: 'missing-parent' },
  ]);
  expect(await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', recordId)).toEqual([
    'long-child-id',
  ]);
});

test('a large conflicting duplicate batch retains each distinct proposal once', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'duplicates-root',
        batchKey: 'duplicates-root',
        items: [planItem('duplicates-root', 'Root')],
      },
    }),
  );
  const child = {
    ...planItem('duplicates-child', 'Child'),
    parentRef: 'duplicates-root',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'duplicates-child',
        batchKey: 'duplicates-child',
        items: [child],
      },
    }),
  );
  const items = Array.from({ length: 1_000 }, (_, index) =>
    index % 2 === 0 ? planItem('duplicates-child', 'Child') : child,
  );
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'duplicates-attempt',
        batchKey: 'duplicates-attempt',
        items,
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('duplicates-attempt')).toHaveLength(2);
  expect(await catalog.checkpointCount('duplicates-child')).toBe(0);
}, 20_000);

test('a batch with many distinct parent proposals keeps every value and invalidates history', async () => {
  const child = planItem('many-parents-child', 'Child');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'many-parents-seed',
        batchKey: 'many-parents-seed',
        items: [child],
      },
    }),
  );
  const items = Array.from({ length: 10_000 }, (_, index) => ({
    ...child,
    parentRef: `missing-parent-${index}`,
  }));
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'many-parents', batchKey: 'many-parents', items },
    }),
  );

  expect(result.checkpoint).toBeNull();
  const evidence = await catalog.evidenceFor('many-parents');
  expect(evidence).toHaveLength(10_000);
  expect(new Set(evidence.map((row) => row.sourceValue))).toEqual(
    new Set(items.map((item) => item.parentRef)),
  );
  expect(await catalog.checkpointCount('many-parents-seed')).toBe(0);
  const replay = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'many-parents', batchKey: 'many-parents', items },
    }),
  );
  expect(replay.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('many-parents')).toHaveLength(10_000);
}, 20_000);

test('repeated conflicting proposals do not exhaust the quarantine transaction', async () => {
  const child = planItem('repeated-child', 'Child');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'repeated-seed',
        batchKey: 'repeated-seed',
        items: [child],
      },
    }),
  );
  const items = Array.from({ length: 20_000 }, (_, index) =>
    index % 2 === 0 ? child : { ...child, parentRef: 'repeated-missing' },
  );
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'repeated-attempt', batchKey: 'repeated-attempt', items },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('repeated-attempt')).toHaveLength(2);
  expect(await catalog.checkpointCount('repeated-seed')).toBe(0);
}, 20_000);
