import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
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

test('a child plan links to its mapped source parent and reuses its checkpoint', async () => {
  const parent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'parent-plan',
        batchKey: 'parent',
        items: [planItem('source-parent', 'Parent')],
      },
    }),
  );
  const parentId = parent.mappings[0]?.planId;
  if (parentId === undefined) throw new Error('parent plan mapping missing');

  const batch = {
    scope: 'child-plan',
    batchKey: 'child',
    items: [{ ...planItem('source-child', 'Child'), parentRef: 'source-parent' }],
  };
  const first = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  const second = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  const childId = first.mappings[0]?.planId;
  if (childId === undefined) throw new Error('child plan mapping missing');

  expect(childId).not.toBe(parentId);
  expect(second.mappings[0]?.planId).toBe(childId);
  expect(second.mappings[0]?.created).toBe(false);
  expect(await catalog.planFor(childId)).toMatchObject({
    name: { en_US: 'Child' },
    parentId,
  });
  expect(await catalog.checkpointCount('child')).toBe(1);
  const dependencies = await catalog.checkpointDependenciesFor('legacy-1', 'child-plan', 'child');
  expect(dependencies).toHaveLength(2);
  expect(dependencies).toEqual(
    expect.arrayContaining([
      { sourceModel: 'account.analytic.plan', sourceRecordId: 'source-parent' },
      { sourceModel: 'account.analytic.plan', sourceRecordId: 'source-child' },
    ]),
  );
});

test('a numeric match to a canonical plan is not a source parent mapping', async () => {
  const root = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'numeric-root',
        batchKey: 'numeric-root',
        items: [planItem('numeric-root-source', 'Numeric root')],
      },
    }),
  );
  const rootId = root.mappings[0]?.planId;
  if (rootId === undefined) throw new Error('root plan mapping missing');
  const parentRef = rootId.toString();
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'numeric-child',
        batchKey: 'numeric-child',
        items: [{ ...planItem('numeric-child-source', 'Child'), parentRef }],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['numeric-child']);
  expect(await catalog.evidenceFor('numeric-child')).toContainEqual({
    sourceValue: parentRef,
  });
  expect(await catalog.mappingFor('legacy-1', 'numeric-child-source')).toBeNull();
});

test('a parent mapping in another installation does not resolve the reference', async () => {
  const foreignSource = {
    installation: 'foreign-parent',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'tracer-1',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: foreignSource,
      batch: {
        scope: 'foreign-root',
        batchKey: 'foreign-root',
        items: [planItem('foreign-parent-id', 'Foreign parent')],
      },
    }),
  );
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'foreign-child',
        batchKey: 'foreign-child',
        items: [
          {
            ...planItem('foreign-child-source', 'Child'),
            parentRef: 'foreign-parent-id',
          },
        ],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['foreign-child']);
  expect(await catalog.evidenceFor('foreign-child')).toContainEqual({
    sourceValue: 'foreign-parent-id',
  });
  expect(await catalog.mappingFor('legacy-1', 'foreign-child-source')).toBeNull();
  expect(await catalog.mappingFor('foreign-parent', 'foreign-parent-id')).not.toBeNull();
});
