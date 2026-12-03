import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  createMigrationFixture,
  readMigrationCatalog,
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

test('a durable blocked scope stays blocked for an unrelated record', async () => {
  const source = {
    installation: 'durable-scope',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'durable-a',
        batchKey: 'durable-valid',
        items: [planItem('Q11', 'Q11 plan')],
      },
    }),
  );
  const late = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'durable-b',
        batchKey: 'durable-unresolved',
        items: [
          {
            ...planItem('Q11', 'Q11 plan'),
            unresolvedSourceValue: 'durable-value',
          },
        ],
      },
    }),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('durable-valid')).toBe(0);
  const unrelated = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'durable-a',
        batchKey: 'durable-unrelated',
        items: [planItem('R11', 'R11 plan')],
      },
    }),
  );
  expect(unrelated.checkpoint).toBeNull();
  expect(await catalog.mappingCount('R11')).toBe(0);
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'durable-c',
        batchKey: 'durable-independent',
        items: [planItem('S11', 'S11 plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});

test('unrelated completed checkpoints survive another item’s unresolved evidence', async () => {
  const source = {
    installation: 'unrelated-history',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-c',
        batchKey: 'history-valid',
        items: [planItem('R12', 'R12 plan')],
      },
    }),
  );
  const mixed = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-b',
        batchKey: 'history-mixed',
        items: [
          {
            ...planItem('Q12', 'Q12 plan'),
            unresolvedSourceValue: 'mixed-value',
          },
          planItem('R12', 'R12 plan'),
        ],
      },
    }),
  );
  expect(mixed.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('history-valid')).toBe(1);
  expect(await catalog.mappingCount('Q12')).toBe(0);
  expect((await catalog.evidenceFor('history-b')).map((row) => row.sourceValue)).toContain(
    'mixed-value',
  );
});
test('blocked-scope provenance records only the scopes each identity affected', async () => {
  const source = {
    installation: 'provenance',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'prov-a',
        batchKey: 'prov-q',
        items: [planItem('PQ', 'PQ plan')],
      },
    }),
  );
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'prov-c',
        batchKey: 'prov-r',
        items: [planItem('PR', 'PR plan')],
      },
    }),
  );
  const blocked = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'prov-b',
        batchKey: 'prov-both',
        items: [
          { ...planItem('PQ', 'PQ plan'), unresolvedSourceValue: 'pq-value' },
          { ...planItem('PR', 'PR plan'), unresolvedSourceValue: 'pr-value' },
        ],
      },
    }),
  );
  expect(blocked.checkpoint).toBeNull();
  expect(await catalog.blockedScopesFor('provenance', 'account.analytic.plan', 'PQ')).toEqual([
    'prov-a',
    'prov-b',
  ]);
  expect(await catalog.blockedScopesFor('provenance', 'account.analytic.plan', 'PR')).toEqual([
    'prov-b',
    'prov-c',
  ]);
  expect(await catalog.checkpointCount('prov-q')).toBe(0);
  expect(await catalog.checkpointCount('prov-r')).toBe(0);
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'prov-d',
        batchKey: 'prov-independent',
        items: [planItem('PS', 'PS plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});
test('the current scope is recorded as affected for an identity with evidence', async () => {
  const source = {
    installation: 'current-scope',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const first = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'current-b',
        batchKey: 'current-unresolved',
        items: [
          {
            ...planItem('Q21', 'Q21 plan'),
            unresolvedSourceValue: 'q21-value',
          },
        ],
      },
    }),
  );
  expect(first.blockedScopes).toEqual(['current-b']);
  const plain = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'current-a',
        batchKey: 'current-plain',
        items: [planItem('Q21', 'Q21 plan')],
      },
    }),
  );
  expect(plain.checkpoint).toBeNull();
  expect(await catalog.blockedScopesFor('current-scope', 'account.analytic.plan', 'Q21')).toEqual([
    'current-a',
    'current-b',
  ]);
  const unrelated = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'current-a',
        batchKey: 'current-unrelated',
        items: [planItem('R21', 'R21 plan')],
      },
    }),
  );
  expect(unrelated.checkpoint).toBeNull();
  expect(await catalog.mappingCount('R21')).toBe(0);
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'current-c',
        batchKey: 'current-independent',
        items: [planItem('S21', 'S21 plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});
