import type { MigrationRequest } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/** One request shape for all public-seam tests; no general framework. */
export function fixtureRequest(
  grant: FixtureGrant,
  overrides: Partial<MigrationRequest> = {},
): MigrationRequest {
  return {
    source: {
      installation: 'legacy-1',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'tracer-1',
    },
    target: {
      mode: 'disposable-fixture',
      database: grant.database,
      runLabel: grant.runLabel,
    },
    batch: {
      scope: 'account.analytic.plan',
      batchKey: 'default',
      items: [],
    },
    ...overrides,
  };
}

/** A valid root plan item carrying the name from the source. */
export function planItem(recordId: string, name: string) {
  return { model: 'account.analytic.plan', recordId, sourcePlanName: name };
}
