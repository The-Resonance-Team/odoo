import type {
  MigrationPartnerBatch,
  MigrationPartnerItem,
  MigrationPartnerRequest,
} from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

export function partner(
  recordId: string,
  overrides: Partial<MigrationPartnerItem> = {},
): MigrationPartnerItem {
  return {
    model: 'res.partner',
    recordId,
    sourceName: 'Synthetic contact',
    sourceType: 'contact',
    sourceIsCompany: false,
    sourceActive: true,
    companyRef: null,
    parentRef: null,
    commercialRef: recordId,
    countryRef: null,
    stateRef: null,
    industryRef: null,
    salespersonRef: null,
    deferred: [],
    ...overrides,
  };
}

export function partnerRequest(
  grant: FixtureGrant,
  installation: string,
  batch: MigrationPartnerBatch,
): MigrationPartnerRequest {
  return {
    source: {
      installation,
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'partner-tracer-1',
    },
    target: { mode: 'disposable-fixture', database: grant.database, runLabel: grant.runLabel },
    batch,
  };
}
