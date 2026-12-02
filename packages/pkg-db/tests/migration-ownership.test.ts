import { expect, test } from 'bun:test';
import {
  MigrationOwnershipError,
  MigrationPreflightError,
  commitAnalyticPlanBatch,
  type MigrationRequest,
} from '@odoo/pkg-db/migration';
import * as fixtureSeam from '@odoo/pkg-db/migration-fixture';

function request(): MigrationRequest {
  return {
    source: {
      installation: 'forged',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 't1',
    },
    target: {
      mode: 'disposable-fixture',
      database: 'odoo_migration_fixture',
      runLabel: 'forged-label-0000',
    },
    batch: {
      scope: 'account.analytic.plan',
      batchKey: 'forged',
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

test('a forged grant cannot reach the concrete write operation', async () => {
  await expect(
    commitAnalyticPlanBatch(
      { database: 'odoo_migration_fixture', runLabel: 'forged-label-0000' },
      request(),
    ),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
});

test('an invalid runtime mode is refused before the grant is consulted', async () => {
  const bad = request();
  const target = {
    ...bad.target,
    mode: 'remote-live' as MigrationRequest['target']['mode'],
  };
  await expect(
    commitAnalyticPlanBatch({ database: 'x', runLabel: 'y' }, { ...bad, target }),
  ).rejects.toBeInstanceOf(MigrationPreflightError);
});

test('renewing a forged grant is refused', async () => {
  await expect(
    fixtureSeam.renewMigrationGrant({
      database: 'odoo_migration_fixture',
      runLabel: 'forged',
    }),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
});
