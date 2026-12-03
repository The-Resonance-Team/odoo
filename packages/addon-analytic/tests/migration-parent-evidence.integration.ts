import { createHash } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import type { MigrationItem } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { fixtureRequest, planItem } from './helpers';
import { acct, acctReq } from './account-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

async function commit(scope: string, items: MigrationItem[]) {
  return migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, { batch: { scope, batchKey: scope, items } }),
  );
}

function longValue(label: string): string {
  return Array.from({ length: 256 }, (_, index) =>
    createHash('sha256').update(`${label}-${index}`).digest('hex'),
  ).join('');
}

test('a long unresolved parent is retained and invalidates the old child checkpoint', async () => {
  const root = await commit('long-root', [planItem('long-root', 'Root')]);
  const child = await commit('long-child', [
    { ...planItem('long-child', 'Child'), parentRef: 'long-root' },
  ]);
  const rootId = root.mappings[0]?.planId;
  const childId = child.mappings[0]?.planId;
  if (rootId === undefined || childId === undefined) throw new Error('plan mapping missing');
  const parentRef = longValue('synthetic-parent');

  const result = await commit('long-attempt', [{ ...planItem('long-child', 'Child'), parentRef }]);
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['long-attempt']);
  expect(await catalog.evidenceFor('long-attempt')).toContainEqual({
    sourceValue: parentRef,
  });
  expect(await catalog.checkpointCount('long-child')).toBe(0);
  expect((await catalog.planFor(childId))?.parentId).toBe(rootId);
  const replay = await commit('long-attempt', [{ ...planItem('long-child', 'Child'), parentRef }]);
  expect(replay.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('long-attempt')).toHaveLength(1);
});

test('an omitted parent and a literal sentinel string remain distinct evidence', async () => {
  const literal = JSON.stringify({ parentRef: null });
  const result = await commit('sentinel-conflict', [
    planItem('sentinel-child', 'Child'),
    { ...planItem('sentinel-child', 'Child'), parentRef: literal },
  ]);
  const evidence = await catalog.evidenceFor('sentinel-conflict');

  expect(result.checkpoint).toBeNull();
  expect(evidence).toHaveLength(2);
  expect(evidence.every((row) => row.sourceValue === literal)).toBe(true);
  expect(await catalog.evidenceDetailsFor('sentinel-conflict')).toEqual(
    expect.arrayContaining([
      {
        sourceInstallation: 'legacy-1',
        sourceModel: 'account.analytic.plan',
        sourceRecordId: 'sentinel-child',
        sourceKind: 'plan-root',
        sourceValue: literal,
      },
      {
        sourceInstallation: 'legacy-1',
        sourceModel: 'account.analytic.plan',
        sourceRecordId: 'sentinel-child',
        sourceKind: 'plan-parent',
        sourceValue: literal,
      },
    ]),
  );
  expect(await catalog.mappingFor('legacy-1', 'sentinel-child')).toBeNull();
});

test('all distinct root assertions survive when a later duplicate has another parent', async () => {
  await commit('variants-root', [planItem('variants-root', 'Root')]);
  const result = await commit('variants-conflict', [
    { ...planItem('variants-child', 'Child'), parentRef: ' ' },
    { ...planItem('variants-child', 'Child'), parentRef: '' },
    { ...planItem('variants-child', 'Child'), parentRef: 'variants-root' },
  ]);
  const evidence = await catalog.evidenceFor('variants-conflict');

  expect(result.checkpoint).toBeNull();
  expect(evidence).toEqual(
    expect.arrayContaining([
      { sourceValue: ' ' },
      { sourceValue: '' },
      { sourceValue: 'variants-root' },
    ]),
  );
  expect(evidence).toHaveLength(3);
  expect(await catalog.mappingFor('legacy-1', 'variants-child')).toBeNull();
});

test('concurrent identical evidence replays preserve one copy of each proposal', async () => {
  const items = [
    planItem('parallel-child', 'Child'),
    { ...planItem('parallel-child', 'Child'), parentRef: 'unmapped-parent' },
  ];
  const results = await Promise.all([
    commit('parallel-evidence', items),
    commit('parallel-evidence', items),
  ]);

  expect(results.every((result) => result.checkpoint === null)).toBe(true);
  const evidence = await catalog.evidenceDetailsFor('parallel-evidence');
  expect(evidence).toHaveLength(2);
  expect(evidence.map((row) => row.sourceKind).sort()).toEqual(['plan-parent', 'plan-root']);
});

test('equal unresolved plan and company references retain distinct provenance', async () => {
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'legacy-1', {
      scope: 'equal-account-refs',
      batchKey: 'equal-account-refs',
      items: [acct('equal-account', 'Account', 'same-ref', 'same-ref')],
    }),
  );

  expect(result.checkpoint).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('equal-account-refs');
  expect(evidence).toHaveLength(2);
  expect(evidence.map((row) => row.sourceKind).sort()).toEqual(['account-company', 'account-plan']);
  expect(evidence.every((row) => row.sourceValue === 'same-ref')).toBe(true);
  expect(await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', 'same-ref')).toEqual(
    [],
  );
});

test('long general evidence invalidates an earlier plan checkpoint without truncation', async () => {
  await commit('long-general-seed', [planItem('long-general', 'Plan')]);
  const sourceValue = longValue('synthetic-general');
  const result = await commit('long-general-evidence', [
    { ...planItem('long-general', 'Plan'), unresolvedSourceValue: sourceValue },
  ]);

  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('long-general-seed')).toBe(0);
  expect(await catalog.evidenceFor('long-general-evidence')).toEqual([{ sourceValue }]);
});

test('a long company reference is retained without creating an account', async () => {
  await commit('long-company-root', [planItem('long-company-root', 'Root')]);
  const companyRef = longValue('synthetic-company');
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'legacy-1', {
      scope: 'long-company-account',
      batchKey: 'long-company-account',
      items: [acct('long-company-account', 'Account', 'long-company-root', companyRef)],
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('long-company-account')).toEqual([{ sourceValue: companyRef }]);
  expect(await catalog.accountMappingFor('legacy-1', 'long-company-account')).toBeNull();
});

test('distinct Unicode spellings remain separate source evidence', async () => {
  const composed = '\u00e9';
  const decomposed = 'e\u0301';
  const result = await commit('unicode-parent-values', [
    { ...planItem('unicode-parent-child', 'Child'), parentRef: composed },
    { ...planItem('unicode-parent-child', 'Child'), parentRef: decomposed },
  ]);
  const evidence = await catalog.evidenceFor('unicode-parent-values');

  expect(result.checkpoint).toBeNull();
  expect(evidence).toHaveLength(2);
  expect(evidence).toEqual(
    expect.arrayContaining([{ sourceValue: composed }, { sourceValue: decomposed }]),
  );
});
