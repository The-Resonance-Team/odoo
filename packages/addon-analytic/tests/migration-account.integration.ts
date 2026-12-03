import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch } from '@odoo/addon-analytic';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationOwnershipError,
  MigrationPreflightError,
  MigrationValidationError,
  MigrationVerificationRequiredError,
  type MigrationAccountBatch,
  type MigrationAccountItem,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, seedPlan } from './account-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;
beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('a real account carries the source name and a real FK to the mapped plan', async () => {
  const planId = await seedPlan(grant, catalog, 'account-basic', 'P1');
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'account-basic', {
      scope: 'account-scope',
      batchKey: 'account-basic',
      items: [acct('A1', 'Apollo', 'P1')],
    }),
  );
  const mapping = await catalog.accountMappingFor('account-basic', 'A1');
  expect(mapping?.accountId).toBe(result.mappings[0]?.accountId);
  if (!mapping) throw new Error('account mapping was not written');
  const account = await catalog.accountFor(mapping.accountId);
  expect(account?.name).toEqual({ en_US: 'Apollo' });
  expect(account?.planId).toBe(planId);
  expect(account?.companyId).toBeNull();
  expect(result.checkpoint).toEqual({
    scope: 'account-scope',
    batchKey: 'account-basic',
  });
  expect(
    await catalog.checkpointDependenciesFor('account-basic', 'account-scope', 'account-basic'),
  ).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'P1',
  });
  expect(await catalog.accountRelationContract()).toEqual({
    mappingTarget: 'AnalyticAccount',
    mappingOnDelete: 'RESTRICT',
    planTarget: 'AnalyticPlan',
    planOnDelete: 'RESTRICT',
  });
});

test('rerun converges and an equal-number expected id cannot claim a new account', async () => {
  const batch: MigrationAccountBatch = {
    scope: 'replay-scope',
    batchKey: 'replay',
    items: [acct('A2', 'Replay', 'P1')],
  };
  const first = await migrateAnalyticAccountBatch(grant, acctReq(grant, 'account-basic', batch));
  const again = await migrateAnalyticAccountBatch(grant, acctReq(grant, 'account-basic', batch));
  expect(again.mappings[0]?.accountId).toBe(first.mappings[0]?.accountId);
  expect(again.mappings[0]?.created).toBe(false);
  expect(await catalog.accountMappingCount('A2')).toBe(1);
  expect(await catalog.checkpointCount('replay')).toBe(1);
  const next = (await catalog.accountCount()) + 1;
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'account-basic', {
        scope: 'coincidence-scope',
        batchKey: 'coincidence',
        items: [{ ...acct('A3', 'Never', 'P1'), expectedAccountId: BigInt(next) }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.accountMappingCount('A3')).toBe(0);
});

test('equal source record ids in two installations get distinct account identities', async () => {
  await seedPlan(grant, catalog, 'install-a', 'P2');
  await seedPlan(grant, catalog, 'install-b', 'P2');
  const a = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'install-a', {
      scope: 'a-scope',
      batchKey: 'a-batch',
      items: [acct('SAME', 'A name', 'P2')],
    }),
  );
  const b = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'install-b', {
      scope: 'b-scope',
      batchKey: 'b-batch',
      items: [acct('SAME', 'B name', 'P2')],
    }),
  );
  expect(a.mappings[0]?.accountId).not.toBe(b.mappings[0]?.accountId);
  expect(await catalog.accountMappingCount('SAME')).toBe(2);
});

test('a mid-batch conflict rolls back the first account, mapping, and checkpoint', async () => {
  const before = await catalog.accountCount();
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'account-basic', {
        scope: 'rollback-scope',
        batchKey: 'rollback',
        items: [
          acct('R1', 'First', 'P1'),
          { ...acct('R2', 'Second', 'P1'), expectedAccountId: 999_999_999n },
        ],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.accountCount()).toBe(before);
  expect(await catalog.accountMappingCount('R1')).toBe(0);
  expect(await catalog.checkpointCount('rollback')).toBe(0);
});

test('an unmapped source plan is quarantined and never matched by numeric equality', async () => {
  const canonical = (await catalog.mappingFor('account-basic', 'P1'))?.planId;
  if (canonical === undefined) throw new Error('plan mapping missing');
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'account-basic', {
      scope: 'unmapped-scope',
      batchKey: 'unmapped',
      items: [
        {
          ...acct('U1', 'Unmapped', canonical.toString()),
          expectedAccountId: canonical,
        },
      ],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['unmapped-scope']);
  expect(await catalog.accountMappingCount('U1')).toBe(0);
  expect((await catalog.evidenceFor('unmapped-scope')).map((row) => row.sourceValue)).toContain(
    canonical.toString(),
  );
});

test('explicit null is supported, a non-null company is evidence, and absence fails closed', async () => {
  const blocked = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'account-basic', {
      scope: 'company-scope',
      batchKey: 'company-nonnull',
      items: [acct('C1', 'With company', 'P1', 'legacy-company-99')],
    }),
  );
  expect(blocked.checkpoint).toBeNull();
  expect(await catalog.accountMappingCount('C1')).toBe(0);
  expect((await catalog.evidenceFor('company-scope')).map((row) => row.sourceValue)).toContain(
    'legacy-company-99',
  );
  expect(blocked.blockedScopes).toEqual(['company-scope']);
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'account-basic', {
        scope: 'company-scope',
        batchKey: 'company-absent',
        items: [
          {
            model: 'account.analytic.account',
            recordId: 'C2',
            sourceAccountName: 'No company',
            planRef: 'P1',
          } as MigrationAccountItem,
        ],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'account-basic', {
        scope: 'company-scope',
        batchKey: 'company-ambiguous',
        items: [acct('C3', 'Blank', 'P1', '  ')],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
  expect(await catalog.accountMappingCount('C2')).toBe(0);
  expect(await catalog.accountMappingCount('C3')).toBe(0);
});

test('changed content and versions require verification', async () => {
  const batch: MigrationAccountBatch = {
    scope: 'version-scope',
    batchKey: 'version-batch',
    items: [acct('V1', 'Versioned', 'P1')],
  };
  await migrateAnalyticAccountBatch(grant, acctReq(grant, 'account-basic', batch));
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'account-basic', {
        ...batch,
        items: [acct('V1', 'Changed name', 'P1')],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationBatchChangedError);
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(
        grant,
        'account-basic',
        {
          scope: 'version-scope',
          batchKey: 'other-key',
          items: [acct('V2', 'Other', 'P1')],
        },
        { scriptVersion: 'tracer-2' },
      ),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(
        grant,
        'account-basic',
        {
          scope: 'new-scope',
          batchKey: 'new-key',
          items: [acct('V3', 'New', 'P1')],
        },
        { version: '20.99' },
      ),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.accountMappingCount('V3')).toBe(0);
});

test('forged grants, stopped grants, and real-cutover mode fail closed', async () => {
  const batch: MigrationAccountBatch = {
    scope: 'grant-scope',
    batchKey: 'grant-batch',
    items: [acct('G1', 'Grant', 'P1')],
  };
  const forged = {
    database: grant.database,
    runLabel: grant.runLabel,
  } as FixtureGrant;
  await expect(
    migrateAnalyticAccountBatch(forged, acctReq(grant, 'account-basic', batch)),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
  await expect(
    migrateAnalyticAccountBatch(grant, {
      ...acctReq(grant, 'account-basic', batch),
      target: {
        mode: 'real-cutover',
        database: grant.database,
        runLabel: grant.runLabel,
      },
    }),
  ).rejects.toBeInstanceOf(MigrationPreflightError);
  const own = await createMigrationFixture();
  await stopMigrationFixture(own);
  await expect(
    migrateAnalyticAccountBatch(own, acctReq(grant, 'account-basic', batch)),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
}, 60_000);

test('concurrent replay of one batch converges without duplicate rows', async () => {
  await seedPlan(grant, catalog, 'race-install', 'P10');
  const request = acctReq(grant, 'race-install', {
    scope: 'race-scope',
    batchKey: 'race-batch',
    items: [acct('Z1', 'Race', 'P10')],
  });
  const [first, second] = await Promise.all([
    migrateAnalyticAccountBatch(grant, request),
    migrateAnalyticAccountBatch(grant, request),
  ]);
  expect(first.mappings[0]?.accountId).toBe(second.mappings[0]?.accountId);
  expect(await catalog.accountMappingCount('Z1')).toBe(1);
  expect(await catalog.checkpointCount('race-batch')).toBe(1);
});
