import { commitAnalyticPlanBatch } from '@odoo/pkg-db/migration';
import type { MigrationRequest, MigrationResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/**
 * Public analytic entrypoint. Only root analytic-plan source data is accepted;
 * the concrete persistence operation snapshots and validates the request
 * before creating real plan rows. No callback or raw transaction is exposed.
 */
export async function migrateAnalyticPlanBatch(
  grant: FixtureGrant,
  request: MigrationRequest,
): Promise<MigrationResult> {
  return commitAnalyticPlanBatch(grant, request);
}
