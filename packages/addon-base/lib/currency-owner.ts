import { commitResCurrencyBatch } from '@odoo/pkg-db/migration';
import type { MigrationCurrencyRequest, MigrationCurrencyResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/**
 * Public `res.currency` entrypoint. Only synthetic source rows are accepted.
 * The concrete operation snapshots and validates all input, uses the owned
 * disposable fixture grant and lock, and exposes no callback, raw transaction,
 * company importer, resolver, or business behavior.
 */
export async function migrateResCurrencyBatch(
  grant: FixtureGrant,
  request: MigrationCurrencyRequest,
): Promise<MigrationCurrencyResult> {
  return commitResCurrencyBatch(grant, request);
}
