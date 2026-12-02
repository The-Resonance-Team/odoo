import { expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import { MigrationConflictError } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq } from './account-helpers';
import { fixtureRequest, planItem } from './helpers';

test('a generated plan ID cannot verify a duplicate created in the same batch', async () => {
  const grant = await createMigrationFixture();
  try {
    const catalog = readMigrationCatalog(grant);
    const item = planItem('new-expected-plan', 'Plan');
    await expect(
      migrateAnalyticPlanBatch(
        grant,
        fixtureRequest(grant, {
          batch: {
            scope: 'expected-plan',
            batchKey: 'expected-plan',
            items: [item, { ...item, expectedPlanId: 1n }],
          },
        }),
      ),
    ).rejects.toBeInstanceOf(MigrationConflictError);
    expect(await catalog.mappingFor('legacy-1', item.recordId)).toBeNull();
    expect(await catalog.checkpointCount('expected-plan')).toBe(0);
    expect(await catalog.planCount()).toBe(0);
  } finally {
    await stopMigrationFixture(grant);
  }
}, 30_000);

test('a generated account ID cannot verify a duplicate created in the same batch', async () => {
  const grant = await createMigrationFixture();
  try {
    const catalog = readMigrationCatalog(grant);
    await migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'expected-account-root',
          batchKey: 'expected-account-root',
          items: [planItem('expected-account-root', 'Root')],
        },
      }),
    );
    const item = acct('new-expected-account', 'Account', 'expected-account-root');
    await expect(
      migrateAnalyticAccountBatch(
        grant,
        acctReq(grant, 'legacy-1', {
          scope: 'expected-account',
          batchKey: 'expected-account',
          items: [item, { ...item, expectedAccountId: 1n }],
        }),
      ),
    ).rejects.toBeInstanceOf(MigrationConflictError);
    expect(await catalog.accountMappingFor('legacy-1', item.recordId)).toBeNull();
    expect(await catalog.checkpointCount('expected-account')).toBe(0);
    expect(await catalog.accountCount()).toBe(0);
  } finally {
    await stopMigrationFixture(grant);
  }
}, 30_000);
