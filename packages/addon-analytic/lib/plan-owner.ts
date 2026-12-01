import { commitAnalyticPlanBatch } from '@odoo/pkg-db/migration';
import type { MigrationRequest, MigrationResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/**
 * Public analytic entrypoint for fixture-only root plans and one child level.
 * The concrete persistence operation snapshots and validates the request
 * before creating plan rows. No callback or raw transaction is exposed.
 */
export async function migrateAnalyticPlanBatch(
  grant: FixtureGrant,
  request: MigrationRequest,
): Promise<MigrationResult> {
  return commitAnalyticPlanBatch(grant, request);
}
