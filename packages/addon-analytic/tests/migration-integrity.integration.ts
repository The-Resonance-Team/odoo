import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  MigrationBatchChangedError,
  MigrationVerificationRequiredError,
} from '@odoo/pkg-db/migration';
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

test('the request name is the only source of truth for a persisted plan', async () => {
  const batch = {
    scope: 'integrity-scope',
    batchKey: 'name-truth',
    items: [planItem('T1', 'Alpha')],
  };
  const result = await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch }));
  const id = result.mappings[0]?.planId;
  if (id === undefined) throw new Error('plan id missing');
  expect((await catalog.planFor(id))?.name).toEqual({ en_US: 'Alpha' });
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: { ...batch, items: [planItem('T1', 'Beta')] },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationBatchChangedError);
});

test('an existing mapping with a changed source name is refused under a new key', async () => {
  const seed = {
    scope: 'integrity-scope',
    batchKey: 'name-seed',
    items: [planItem('T2', 'Original')],
  };
  await migrateAnalyticPlanBatch(grant, fixtureRequest(grant, { batch: seed }));
  await expect(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          ...seed,
          batchKey: 'name-changed',
          items: [planItem('T2', 'Different')],
        },
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.checkpointCount('name-changed')).toBe(0);
});

test('quarantine follows an identity across scopes in both orders', async () => {
  const first = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: {
        installation: 'identity-scope',
        version: '20.0',
        addonProfile: 'base',
        scriptVersion: 't1',
      },
      batch: {
        scope: 'scope-one',
        batchKey: 'quarantine-one',
        items: [
          {
            ...planItem('Q1', 'Quarantined'),
            unresolvedSourceValue: 'kept-value',
          },
        ],
      },
    }),
  );
  expect(first.blockedScopes).toEqual(['scope-one']);
  const other = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: {
        installation: 'identity-scope',
        version: '20.0',
        addonProfile: 'base',
        scriptVersion: 't1',
      },
      batch: {
        scope: 'scope-two',
        batchKey: 'plain-two',
        items: [planItem('Q1', 'Quarantined')],
      },
    }),
  );
  expect(other.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('plain-two')).toBe(0);

  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source: {
        installation: 'identity-scope',
        version: '20.0',
        addonProfile: 'base',
        scriptVersion: 't1',
      },
      batch: {
        scope: 'scope-three',
        batchKey: 'independent-three',
        items: [planItem('Q2', 'Independent')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});

test('simultaneous quarantine and valid calls keep a truthful independent batch', async () => {
  const scope = 'simultaneous-scope';
  const source = {
    installation: 'simultaneous',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const results = await Promise.all([
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source,
        batch: {
          scope,
          batchKey: 'simultaneous-quarantine',
          items: [
            {
              ...planItem('S1', 'Unresolved'),
              unresolvedSourceValue: 'sim-value',
            },
          ],
        },
      }),
    ),
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source,
        batch: {
          scope,
          batchKey: 'simultaneous-valid',
          items: [planItem('S2', 'Valid plan')],
        },
      }),
    ),
  ]);
  // The installation lock serializes the calls; either order is valid.
  expect(results.some((result) => result.blockedScopes.includes(scope))).toBe(true);
  expect(await catalog.checkpointCount('simultaneous-quarantine')).toBe(0);
  expect(await catalog.blockedScopesFor('simultaneous', 'account.analytic.plan', 'S1')).toContain(
    scope,
  );
  expect((await catalog.evidenceFor(scope)).map((row) => row.sourceValue)).toContain('sim-value');
  // S2 either committed before quarantine or was blocked by it: its result,
  // mapping, and checkpoint must agree on which actually happened.
  const validCheckpoints = await catalog.checkpointCount('simultaneous-valid');
  expect(validCheckpoints).toBe(await catalog.mappingCount('S2'));
  expect(results[1]?.checkpoint).toEqual(
    validCheckpoints === 1 ? { scope, batchKey: 'simultaneous-valid' } : null,
  );
  if (validCheckpoints === 1) {
    const s2Mapping = await catalog.mappingFor('simultaneous', 'S2');
    expect(s2Mapping?.planId).toBe(results[1]?.mappings[0]?.planId);
    const s2PlanId = s2Mapping?.planId;
    if (s2PlanId === undefined) throw new Error('valid batch mapping missing');
    expect((await catalog.planFor(s2PlanId))?.name).toEqual({
      en_US: 'Valid plan',
    });
  } else {
    expect(results[1]?.mappings).toEqual([]);
  }
  // Whichever call won the lock, the scope stays blocked for later work.
  const later = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope,
        batchKey: 'simultaneous-later',
        items: [planItem('S3', 'S3 plan')],
      },
    }),
  );
  expect(later.checkpoint).toBeNull();
  expect(await catalog.mappingCount('S3')).toBe(0);
});
test('late unresolved evidence in another scope invalidates the prior completed scope', async () => {
  const source = {
    installation: 'late-evidence',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const first = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'late-scope-a',
        batchKey: 'late-valid',
        items: [planItem('Q9', 'Q plan')],
      },
    }),
  );
  expect(first.checkpoint).not.toBeNull();
  const late = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'late-scope-b',
        batchKey: 'late-unresolved',
        items: [{ ...planItem('Q9', 'Q plan'), unresolvedSourceValue: 'late-value' }],
      },
    }),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('late-valid')).toBe(0);
  expect((await catalog.evidenceFor('late-scope-b')).map((row) => row.sourceValue)).toContain(
    'late-value',
  );
  const independent = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'late-scope-c',
        batchKey: 'late-independent',
        items: [planItem('R9', 'R plan')],
      },
    }),
  );
  expect(independent.checkpoint).not.toBeNull();
});

test('concurrent cross-scope calls for one identity cannot keep a stale checkpoint', async () => {
  const source = {
    installation: 'cross-scope-race',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 't1',
  };
  const results = await Promise.all([
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source,
        batch: {
          scope: 'race-a',
          batchKey: 'race-unresolved',
          items: [
            {
              ...planItem('Q10', 'Q10 plan'),
              unresolvedSourceValue: 'race-value',
            },
          ],
        },
      }),
    ),
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        source,
        batch: {
          scope: 'race-b',
          batchKey: 'race-valid',
          items: [planItem('Q10', 'Q10 plan')],
        },
      }),
    ),
  ]);
  expect(results.some((result) => result.blockedScopes.includes('race-a'))).toBe(true);
  expect((await catalog.evidenceFor('race-a')).map((row) => row.sourceValue)).toContain(
    'race-value',
  );
  expect(await catalog.checkpointCount('race-unresolved')).toBe(0);
  expect(await catalog.checkpointCount('race-valid')).toBe(0);
});
