import { commitAnalyticAccountBatch } from '@odoo/pkg-db/migration';
import type { MigrationAccountRequest, MigrationAccountResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/**
 * Public analytic-account entrypoint. Only synthetic `account.analytic.account`
 * source rows are accepted. The concrete persistence operation snapshots and
 * validates the request, resolves the source plan reference through the
 * approved migration seam, and exposes no callback, raw transaction, company
 * importer, hierarchy, or distribution.
 */
export async function migrateAnalyticAccountBatch(
  grant: FixtureGrant,
  request: MigrationAccountRequest,
): Promise<MigrationAccountResult> {
  return commitAnalyticAccountBatch(grant, request);
}
