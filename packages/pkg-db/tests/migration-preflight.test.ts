import { expect, test } from 'bun:test';
import {
  MigrationOwnershipError,
  MigrationPreflightError,
  commitAnalyticPlanBatch,
  type MigrationRequest,
} from '@odoo/pkg-db/migration';

const forgedGrant = {
  database: 'odoo_migration_fixture',
  runLabel: 'run-forged-label-0000',
};

function request(mode: string = 'disposable-fixture'): MigrationRequest {
  return {
    source: {
      installation: 'legacy-1',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'tracer-1',
    },
    target: {
      mode: mode as MigrationRequest['target']['mode'],
      database: 'odoo_migration_fixture',
      runLabel: 'run-forged-label-0000',
    },
    batch: {
      scope: 'account.analytic.plan',
      batchKey: 'batch-1',
      items: [
        {
          model: 'account.analytic.plan',
          recordId: '1',
          sourcePlanName: 'Plan',
        },
      ],
    },
  };
}

test('an invalid runtime mode is refused before any grant lookup', async () => {
  await expect(commitAnalyticPlanBatch(forgedGrant, request('production'))).rejects.toBeInstanceOf(
    MigrationPreflightError,
  );
});

test('real cutover is refused explicitly', async () => {
  await expect(
    commitAnalyticPlanBatch(forgedGrant, request('real-cutover')),
  ).rejects.toBeInstanceOf(MigrationPreflightError);
});

test('an object shaped like a client cannot pass the seam', async () => {
  const fake = {
    ...forgedGrant,
    $queryRaw: async () => [],
    $transaction: async (fn: (tx: unknown) => unknown) => fn({}),
  };
  await expect(commitAnalyticPlanBatch(fake, request())).rejects.toBeInstanceOf(
    MigrationOwnershipError,
  );
});
