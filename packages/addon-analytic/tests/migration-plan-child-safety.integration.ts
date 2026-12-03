import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import type { MigrationItem } from '@odoo/pkg-db/migration';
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

async function commit(key: string, item: MigrationItem) {
  return migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: key, batchKey: key, items: [item] },
    }),
  );
}

async function hierarchy(prefix: string) {
  const rootRef = `${prefix}-root`;
  const childRef = `${prefix}-child`;
  const root = await commit(rootRef, planItem(rootRef, 'Root'));
  const child = await commit(childRef, {
    ...planItem(childRef, 'Child'),
    parentRef: rootRef,
  });
  const rootId = root.mappings[0]?.planId;
  const childId = child.mappings[0]?.planId;
  if (rootId === undefined || childId === undefined) throw new Error('plan mapping missing');
  return { rootRef, childRef, rootId, childId };
}

test('a deeper hierarchy is quarantined without creating the grandchild', async () => {
  const { childRef, childId } = await hierarchy('nested');
  const result = await commit('nested-grandchild', {
    ...planItem('nested-grandchild', 'Grandchild'),
    parentRef: childRef,
  });

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['nested-grandchild']);
  expect(await catalog.evidenceFor('nested-grandchild')).toContainEqual({
    sourceValue: childRef,
  });
  expect(await catalog.mappingFor('legacy-1', 'nested-grandchild')).toBeNull();
  expect((await catalog.mappingFor('legacy-1', childRef))?.planId).toBe(childId);
  expect(await catalog.checkpointCount(childRef)).toBe(1);
});

test('an account referring to a child plan stays quarantined', async () => {
  const { childRef, childId } = await hierarchy('account-child');
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'legacy-1', {
      scope: 'account-child-scope',
      batchKey: 'account-child-batch',
      items: [acct('account-on-child', 'Account', childRef)],
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['account-child-scope']);
  expect(await catalog.evidenceFor('account-child-scope')).toContainEqual({
    sourceValue: childRef,
  });
  expect(await catalog.accountMappingFor('legacy-1', 'account-on-child')).toBeNull();
  expect((await catalog.mappingFor('legacy-1', childRef))?.planId).toBe(childId);
});

test('late parent quarantine invalidates only dependent checkpoints', async () => {
  const { rootRef, childRef, rootId, childId } = await hierarchy('late-parent');
  await commit('independent', planItem('independent', 'Independent'));
  await commit('late-parent-evidence', {
    ...planItem(rootRef, 'Root'),
    unresolvedSourceValue: 'unresolved-parent-value',
  });

  expect(await catalog.checkpointCount(rootRef)).toBe(0);
  expect(await catalog.checkpointCount(childRef)).toBe(0);
  expect(await catalog.checkpointCount('independent')).toBe(1);
  expect(await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', rootRef)).toContain(
    childRef,
  );
  expect(await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', childRef)).toEqual([]);
  expect((await catalog.mappingFor('legacy-1', childRef))?.planId).toBe(childId);
  expect((await catalog.planFor(childId))?.parentId).toBe(rootId);
});

test('reparenting a mapped child records the proposed source parent and leaves rows unchanged', async () => {
  const { childRef, rootId, childId } = await hierarchy('reparent');
  await commit('other-root', planItem('other-root', 'Other root'));
  const result = await commit('reparent-attempt', {
    ...planItem(childRef, 'Child'),
    parentRef: 'other-root',
  });

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['reparent-attempt']);
  expect(await catalog.evidenceFor('reparent-attempt')).toContainEqual({
    sourceValue: 'other-root',
  });
  expect(await catalog.checkpointCount(childRef)).toBe(0);
  expect((await catalog.planFor(childId))?.parentId).toBe(rootId);
});

test('promoting a mapped child to a root is preserved as unresolved evidence', async () => {
  const { childRef, rootId, childId } = await hierarchy('promote');
  const result = await commit('promote-attempt', planItem(childRef, 'Child'));

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['promote-attempt']);
  expect(await catalog.evidenceFor('promote-attempt')).toContainEqual({
    sourceValue: JSON.stringify({ parentRef: null }),
  });
  expect(await catalog.checkpointCount(childRef)).toBe(0);
  expect((await catalog.planFor(childId))?.parentId).toBe(rootId);
});

test('conflicting duplicate source identities preserve both proposed parent values', async () => {
  await commit('duplicate-root', planItem('duplicate-root', 'Root'));
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'duplicate-child',
        batchKey: 'duplicate-child',
        items: [
          {
            ...planItem('duplicate-child', 'Child'),
            parentRef: 'duplicate-root',
          },
          planItem('duplicate-child', 'Child'),
        ],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.evidenceFor('duplicate-child')).toEqual(
    expect.arrayContaining([
      { sourceValue: 'duplicate-root' },
      { sourceValue: JSON.stringify({ parentRef: null }) },
    ]),
  );
  expect(await catalog.mappingFor('legacy-1', 'duplicate-child')).toBeNull();
});
