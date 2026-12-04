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

test('a late unresolved identity voids only the batch that claimed it', async () => {
  const source = {
    installation: 'checkpoint-history',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const q = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-a',
        batchKey: 'history-q-batch',
        items: [planItem('HQ', 'HQ plan')],
      },
    }),
  );
  const r = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-a',
        batchKey: 'history-r-batch',
        items: [planItem('HR', 'HR plan')],
      },
    }),
  );
  expect(q.checkpoint).not.toBeNull();
  expect(r.checkpoint).not.toBeNull();

  const late = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-b',
        batchKey: 'history-q-quarantine',
        items: [{ ...planItem('HQ', 'HQ plan'), unresolvedSourceValue: 'hq-value' }],
      },
    }),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('history-q-batch')).toBe(0);
  expect(await catalog.checkpointCount('history-r-batch')).toBe(1);
  const rMapping = await catalog.mappingFor('checkpoint-history', 'HR');
  expect(rMapping?.planId).toBe(r.mappings[0]?.planId);
  const rPlanId = rMapping?.planId;
  if (rPlanId === undefined) throw new Error('independent batch mapping was lost');
  expect((await catalog.planFor(rPlanId))?.name).toEqual({ en_US: 'HR plan' });
  expect(
    await catalog.blockedScopesFor('checkpoint-history', 'account.analytic.plan', 'HQ'),
  ).toEqual(['history-a', 'history-b']);

  const inBlockedScope = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-a',
        batchKey: 'history-later',
        items: [planItem('HR2', 'HR2 plan')],
      },
    }),
  );
  expect(inBlockedScope.checkpoint).toBeNull();
  expect(await catalog.mappingCount('HR2')).toBe(0);
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'history-c',
        batchKey: 'history-independent',
        items: [planItem('HS', 'HS plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});

test('a quarantine voids the whole completed batch that claimed the identity', async () => {
  const source = {
    installation: 'shared-batch',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const shared = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'shared-a',
        batchKey: 'shared-completed',
        items: [planItem('SQ', 'SQ plan'), planItem('SR', 'SR plan')],
      },
    }),
  );
  expect(shared.checkpoint).not.toBeNull();
  const late = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'shared-b',
        batchKey: 'shared-quarantine',
        items: [{ ...planItem('SQ', 'SQ plan'), unresolvedSourceValue: 'sq-value' }],
      },
    }),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('shared-completed')).toBe(0);
  expect(await catalog.blockedScopesFor('shared-batch', 'account.analytic.plan', 'SQ')).toEqual([
    'shared-a',
    'shared-b',
  ]);
});

test('a quarantine before a valid batch keeps that batch and its evidence', async () => {
  const source = {
    installation: 'order-reverse',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const late = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'order-b',
        batchKey: 'order-quarantine',
        items: [{ ...planItem('OQ', 'OQ plan'), unresolvedSourceValue: 'oq-value' }],
      },
    }),
  );
  expect(late.checkpoint).toBeNull();
  const valid = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'order-a',
        batchKey: 'order-valid',
        items: [planItem('OR', 'OR plan')],
      },
    }),
  );
  expect(valid.checkpoint).not.toBeNull();
  const replay = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'order-a',
        batchKey: 'order-replay',
        items: [planItem('OQ', 'OQ plan')],
      },
    }),
  );
  expect(replay.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('order-valid')).toBe(1);
  expect(await catalog.mappingCount('OQ')).toBe(0);
  expect((await catalog.evidenceFor('order-b')).map((row) => row.sourceValue)).toContain(
    'oq-value',
  );
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'order-c',
        batchKey: 'order-independent',
        items: [planItem('OS', 'OS plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});
