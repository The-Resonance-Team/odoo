import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import type {
  MigrationAccountBatch,
  MigrationAccountItem,
  MigrationAccountRequest,
  MigrationItem,
  MigrationSource,
} from '@odoo/pkg-db/migration';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { fixtureRequest, planItem } from './helpers';

export function src(
  installation: string,
  overrides: Partial<MigrationSource> = {},
): MigrationSource {
  return {
    installation,
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'tracer-1',
    ...overrides,
  };
}

export function planReq(
  grant: FixtureGrant,
  installation: string,
  scope: string,
  batchKey: string,
  items: MigrationItem[],
) {
  return fixtureRequest(grant, {
    source: src(installation),
    batch: { scope, batchKey, items },
  });
}

export function acctReq(
  grant: FixtureGrant,
  installation: string,
  batch: MigrationAccountBatch,
  overrides: Partial<MigrationSource> = {},
): MigrationAccountRequest {
  return {
    source: src(installation, overrides),
    target: {
      mode: 'disposable-fixture',
      database: grant.database,
      runLabel: grant.runLabel,
    },
    batch,
  };
}

export function acct(
  recordId: string,
  sourceAccountName: string,
  planRef: string,
  companyRef: string | null = null,
): MigrationAccountItem {
  return {
    model: 'account.analytic.account',
    recordId,
    sourceAccountName,
    planRef,
    companyRef,
  };
}

export async function seedPlan(
  grant: FixtureGrant,
  catalog: MigrationCatalog,
  installation: string,
  recordId: string,
  scope = 'plan-scope',
): Promise<bigint> {
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, installation, scope, `plan-${recordId}`, [
      planItem(recordId, `${recordId} plan`),
    ]),
  );
  const mapping = await catalog.mappingFor(installation, recordId);
  if (!mapping) throw new Error('plan mapping was not written');
  return mapping.planId;
}
