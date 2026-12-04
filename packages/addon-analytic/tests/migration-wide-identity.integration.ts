import { createHash } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, planReq } from './account-helpers';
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

function longValue(label: string): string {
  return Array.from({ length: 256 }, (_, index) =>
    createHash('sha256').update(`${label}-${index}`).digest('hex'),
  ).join('');
}

test('concurrent wide-key replays preserve one mapping and one blocked scope per identity', async () => {
  const installation = longValue('wide-installation');
  const recordId = longValue('wide-record');
  const scope = longValue('wide-scope');
  const batchKey = longValue('wide-batch');
  const source = {
    installation,
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'tracer-1',
  };
  const item = planItem(recordId, 'Wide plan');
  const request = fixtureRequest(grant, {
    source,
    batch: { scope, batchKey, items: [item] },
  });
  const results = await Promise.all([
    migrateAnalyticPlanBatch(grant, request),
    migrateAnalyticPlanBatch(grant, request),
  ]);

  expect(results[0]?.mappings[0]?.planId).toBe(results[1]?.mappings[0]?.planId);
  expect(await catalog.mappingCount(recordId)).toBe(1);
  expect(await catalog.checkpointCount(batchKey)).toBe(1);

  const attemptScope = longValue('wide-attempt');
  const attempt = fixtureRequest(grant, {
    source,
    batch: {
      scope: attemptScope,
      batchKey: 'wide-evidence',
      items: [{ ...item, unresolvedSourceValue: 'wide-evidence' }],
    },
  });
  const blocked = await Promise.all([
    migrateAnalyticPlanBatch(grant, attempt),
    migrateAnalyticPlanBatch(grant, attempt),
  ]);
  expect(blocked.every((result) => result.checkpoint === null)).toBe(true);
  expect(await catalog.checkpointCount(batchKey)).toBe(0);
  expect(await catalog.evidenceFor(attemptScope)).toEqual([{ sourceValue: 'wide-evidence' }]);
  const scopes = await catalog.blockedScopesFor(installation, 'account.analytic.plan', recordId);
  expect(scopes).toHaveLength(2);
  expect(new Set(scopes)).toEqual(new Set([scope, attemptScope]));
}, 20_000);

test('a wide account identity remains unique and late evidence blocks its checkpoint', async () => {
  const installation = 'wide-account-installation';
  const recordId = longValue('wide-account');
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, installation, 'account-wide-root', 'account-wide-root', [
      planItem('account-wide-root', 'Root'),
    ]),
  );
  const item = acct(recordId, 'Account', 'account-wide-root');
  const request = acctReq(grant, installation, {
    scope: 'account-wide-seed',
    batchKey: 'account-wide-seed',
    items: [item],
  });
  const results = await Promise.all([
    migrateAnalyticAccountBatch(grant, request),
    migrateAnalyticAccountBatch(grant, request),
  ]);

  expect(results[0]?.mappings[0]?.accountId).toBe(results[1]?.mappings[0]?.accountId);
  expect(await catalog.accountMappingCount(recordId)).toBe(1);
  expect(await catalog.checkpointCount('account-wide-seed')).toBe(1);
  const blocked = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, installation, {
      scope: 'account-wide-evidence',
      batchKey: 'account-wide-evidence',
      items: [{ ...item, unresolvedSourceValue: 'account-evidence' }],
    }),
  );
  expect(blocked.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('account-wide-seed')).toBe(0);
  expect(await catalog.evidenceFor('account-wide-evidence')).toEqual([
    { sourceValue: 'account-evidence' },
  ]);
}, 20_000);

test('a new wide identity does not roll back quarantine of an earlier mapped identity', async () => {
  const old = planItem('mixed-existing', 'Existing');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'mixed-seed', batchKey: 'mixed-seed', items: [old] },
    }),
  );
  const recordId = longValue('mixed-wide-record');
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'mixed-attempt',
        batchKey: 'mixed-attempt',
        items: [
          { ...old, unresolvedSourceValue: 'existing-evidence' },
          { ...planItem(recordId, 'Wide child'), parentRef: 'missing-parent' },
        ],
      },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('mixed-seed')).toBe(0);
  const evidence = await catalog.evidenceDetailsFor('mixed-attempt');
  expect(evidence).toHaveLength(2);
  expect(evidence.some((row) => row.sourceRecordId === recordId)).toBe(true);
  expect(await catalog.blockedScopesFor('legacy-1', 'account.analytic.plan', recordId)).toEqual([
    'mixed-attempt',
  ]);
});
