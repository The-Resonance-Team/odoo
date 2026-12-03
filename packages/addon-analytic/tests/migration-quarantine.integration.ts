import { afterAll, beforeAll, expect, test } from 'bun:test';
import { MigrationVerificationRequiredError } from '@odoo/pkg-db/migration';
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

function source(installation: string) {
  return {
    installation,
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'tracer-1',
  };
}

test('a quarantined id blocks a different valid id in the same scope', async () => {
  const scope = 'blocked-scope';
  const first = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('scope-a'),
      batch: {
        scope,
        batchKey: 'a',
        items: [{ ...planItem('A', 'A plan'), unresolvedSourceValue: 'source-A' }],
      },
    }),
  );
  expect(first.blockedScopes).toEqual([scope]);
  const second = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('scope-a'),
      batch: { scope, batchKey: 'b', items: [planItem('B', 'B plan')] },
    }),
  );
  expect(second.checkpoint).toBeNull();
  expect(second.blockedScopes).toEqual([scope]);
  expect(await catalog.checkpointCount('b')).toBe(0);
  expect(await catalog.mappingCount('B')).toBe(0);
});

test('a different scope continues while the blocked scope stays quarantined', async () => {
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('scope-a'),
      batch: {
        scope: 'independent-scope',
        batchKey: 'independent',
        items: [planItem('C', 'Independent plan')],
      },
    }),
  );
  expect(result.blockedScopes).toEqual([]);
  expect(result.checkpoint).not.toBeNull();
  expect(await catalog.checkpointCount('independent')).toBe(1);
});

test('every unresolved source value is preserved with its own scope', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('evidence'),
      batch: {
        scope: 'evidence-scope',
        batchKey: 'evidence',
        items: [
          { ...planItem('D', 'D plan'), unresolvedSourceValue: 'first-value' },
          { ...planItem('D', 'D plan'), unresolvedSourceValue: 'second-value' },
        ],
      },
    }),
  );
  const values = await catalog.evidenceFor('evidence-scope');
  expect(values.map((row) => row.sourceValue).sort()).toEqual(['first-value', 'second-value']);
});

test('a plain replay does not convert quarantined evidence into a plan', async () => {
  const request = fixtureRequest(grant, {
    source: source('replay'),
    batch: {
      scope: 'replay-scope',
      batchKey: 'replay',
      items: [{ ...planItem('E', 'E plan'), unresolvedSourceValue: 'kept' }],
    },
  });
  await migrateAnalyticPlanBatch(grant, request);
  const replay = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('replay'),
      batch: {
        scope: 'replay-scope',
        batchKey: 'replay',
        items: [planItem('E', 'E plan')],
      },
    }),
  );
  expect(replay.checkpoint).toBeNull();
  expect(await catalog.mappingCount('E')).toBe(0);
  expect((await catalog.evidenceFor('replay-scope')).map((row) => row.sourceValue)).toEqual([
    'kept',
  ]);
});

test('an unresolved dummy cannot bypass the completed-key content hash', async () => {
  const batch = {
    scope: 'hash-scope',
    batchKey: 'hash-key',
    items: [planItem('F', 'Completed plan')],
  };
  await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  const replay = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        ...batch,
        items: [
          planItem('F', 'Completed plan'),
          { ...planItem('G', 'Injected'), unresolvedSourceValue: 'dummy' },
        ],
      },
    }),
  );
  expect(replay.checkpoint).toBeNull();
  expect(replay.blockedScopes).toEqual(['hash-scope']);
  expect(await catalog.mappingCount('G')).toBe(0);
  // The dummy identity was never claimed by the completed batch: only the
  // scope is blocked, and F's checkpoint and mapping stay truthful.
  expect(await catalog.checkpointCount('hash-key')).toBe(1);
  expect(await catalog.mappingCount('F')).toBe(1);
  expect((await catalog.evidenceFor('hash-scope')).map((row) => row.sourceValue)).toContain(
    'dummy',
  );
  const later = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'hash-scope',
        batchKey: 'hash-later',
        items: [planItem('H2', 'H2 plan')],
      },
    }),
  );
  expect(later.checkpoint).toBeNull();
  expect(await catalog.mappingCount('H2')).toBe(0);
});

test('changed versions on the unresolved branch require verification', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('versioned'),
      batch: {
        scope: 'version-scope',
        batchKey: 'version-seed',
        items: [planItem('H', 'Versioned plan')],
      },
    }),
  );
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source: { ...source('versioned'), scriptVersion: 'tracer-2' },
        batch: {
          scope: 'version-scope',
          batchKey: 'version-seed',
          items: [
            {
              ...planItem('H', 'Versioned plan'),
              unresolvedSourceValue: 'late',
            },
          ],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
});

test('quarantine first deterministically blocks a later valid batch', async () => {
  const scope = 'quarantine-first';
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('order-a'),
      batch: {
        scope,
        batchKey: 'quarantine-a',
        items: [{ ...planItem('QA', 'QA plan'), unresolvedSourceValue: 'qa-value' }],
      },
    }),
  );
  const later = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('order-a'),
      batch: { scope, batchKey: 'valid-a', items: [planItem('QB', 'QB plan')] },
    }),
  );
  expect(later.checkpoint).toBeNull();
  expect(await catalog.mappingCount('QB')).toBe(0);
});

test('a later quarantine blocks the scope without voiding an independent batch', async () => {
  const scope = 'valid-first';
  const first = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('order-b'),
      batch: { scope, batchKey: 'valid-b', items: [planItem('VC', 'VC plan')] },
    }),
  );
  expect(first.checkpoint).not.toBeNull();
  const blocked = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('order-b'),
      batch: {
        scope,
        batchKey: 'quarantine-b',
        items: [{ ...planItem('VD', 'VD plan'), unresolvedSourceValue: 'vd-value' }],
      },
    }),
  );
  expect(blocked.checkpoint).toBeNull();
  // VD was never claimed by VC's batch: its checkpoint and business row stay,
  // while the scope remains blocked for all later work.
  expect(await catalog.checkpointCount('valid-b')).toBe(1);
  expect(await catalog.mappingCount('VC')).toBe(1);
  expect((await catalog.evidenceFor(scope)).map((row) => row.sourceValue)).toContain('vd-value');
  const later = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: source('order-b'),
      batch: {
        scope,
        batchKey: 'valid-after-quarantine',
        items: [planItem('VE', 'VE plan')],
      },
    }),
  );
  expect(later.checkpoint).toBeNull();
  expect(await catalog.mappingCount('VE')).toBe(0);
});
