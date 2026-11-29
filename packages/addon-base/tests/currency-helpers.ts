import type {
  MigrationCurrencyBatch,
  MigrationCurrencyItem,
  MigrationCurrencyRequest,
  MigrationSource,
} from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

export function src(
  installation: string,
  overrides: Partial<MigrationSource> = {},
): MigrationSource {
  return {
    installation,
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'currency-tracer-1',
    ...overrides,
  };
}

export function curReq(
  grant: FixtureGrant,
  installation: string,
  batch: MigrationCurrencyBatch,
  overrides: Partial<MigrationSource> = {},
): MigrationCurrencyRequest {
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

export function cur(
  recordId: string,
  sourceCode: string,
  sourceSymbol: string,
): MigrationCurrencyItem {
  return { model: 'res.currency', recordId, sourceCode, sourceSymbol };
}
