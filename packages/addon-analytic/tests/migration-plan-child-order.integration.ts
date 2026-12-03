import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import { MigrationConflictError } from '@odoo/pkg-db/migration';
import type { MigrationItem } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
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

async function commit(scope: string, items: MigrationItem[]) {
  return migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, { batch: { scope, batchKey: scope, items } }),
  );
}

test('a parent quarantined first blocks a later child without inventing child evidence', async () => {
  await commit('before-root', [planItem('before-root', 'Root')]);
  await commit('before-evidence', [
    {
      ...planItem('before-root', 'Root'),
      unresolvedSourceValue: 'parent-value',
    },
  ]);
  const child = await commit('before-child', [
    { ...planItem('before-child', 'Child'), parentRef: 'before-root' },
  ]);

  expect(child.checkpoint).toBeNull();
  expect(child.blockedScopes).toEqual(['before-child']);
  expect(await catalog.mappingFor('legacy-1', 'before-child')).toBeNull();
  expect(
    await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', 'before-root'),
  ).toContain('before-child');
  expect(
    await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', 'before-child'),
  ).toEqual([]);
});

test('concurrent parent quarantine and child creation leave no completed child checkpoint', async () => {
  await commit('race-root', [planItem('race-root', 'Root')]);
  const [child, evidence] = await Promise.all([
    commit('race-child', [{ ...planItem('race-child', 'Child'), parentRef: 'race-root' }]),
    commit('race-evidence', [
      {
        ...planItem('race-root', 'Root'),
        unresolvedSourceValue: 'race-parent-value',
      },
    ]),
  ]);

  expect(evidence.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('race-child')).toBe(0);
  expect(
    await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', 'race-root'),
  ).toContain('race-child');
  const mapping = await catalog.mappingFor('legacy-1', 'race-child');
  if (child.checkpoint === null) {
    expect(mapping).toBeNull();
  } else {
    expect(mapping?.planId).toBe(child.mappings[0]?.planId);
  }
});

test('a parent first appearing in the same batch is retained as unresolved', async () => {
  const result = await commit('same-batch', [
    planItem('same-batch-root', 'Root'),
    { ...planItem('same-batch-child', 'Child'), parentRef: 'same-batch-root' },
  ]);

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('same-batch')).toContainEqual({
    sourceValue: 'same-batch-root',
  });
  expect(await catalog.mappingFor('legacy-1', 'same-batch-root')).toBeNull();
  expect(await catalog.mappingFor('legacy-1', 'same-batch-child')).toBeNull();
  expect(
    await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', 'same-batch-root'),
  ).toEqual([]);
});

test('a blank parent value on reparent is kept exactly', async () => {
  await commit('blank-root', [planItem('blank-root', 'Root')]);
  const child = await commit('blank-child', [
    { ...planItem('blank-child', 'Child'), parentRef: 'blank-root' },
  ]);
  const childId = child.mappings[0]?.planId;
  if (childId === undefined) throw new Error('child mapping missing');
  const result = await commit('blank-attempt', [
    { ...planItem('blank-child', 'Child'), parentRef: '  ' },
  ]);

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('blank-attempt')).toContainEqual({
    sourceValue: '  ',
  });
  expect((await catalog.planFor(childId))?.parentId).not.toBeNull();
});

test('a failed child batch rolls back an earlier child row and checkpoint', async () => {
  await commit('rollback-root', [planItem('rollback-root', 'Root')]);
  await expect(
    commit('rollback-children', [
      { ...planItem('rollback-first', 'First'), parentRef: 'rollback-root' },
      {
        ...planItem('rollback-second', 'Second'),
        parentRef: 'rollback-root',
        expectedPlanId: 999n,
      },
    ]),
  ).rejects.toBeInstanceOf(MigrationConflictError);

  expect(await catalog.mappingFor('legacy-1', 'rollback-first')).toBeNull();
  expect(await catalog.mappingFor('legacy-1', 'rollback-second')).toBeNull();
  expect(await catalog.checkpointCount('rollback-children')).toBe(0);
  expect(await catalog.mappingFor('legacy-1', 'rollback-root')).not.toBeNull();
});
