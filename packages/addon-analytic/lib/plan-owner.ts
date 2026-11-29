import { MigrationValidationError, commitAnalyticPlanBatch } from '@odoo/pkg-db/migration';
import type { MigrationRequest, MigrationResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/**
 * Public analytic entrypoint. Only root analytic-plan source data is accepted;
 * the concrete persistence operation creates the real plan rows. No callback
 * or raw transaction is exposed to callers.
 */
export async function migrateAnalyticPlanBatch(
  grant: FixtureGrant,
  request: MigrationRequest,
): Promise<MigrationResult> {
  const invalid = request.batch.items.find((item) => item.model !== 'account.analytic.plan');
  if (invalid) {
    throw new MigrationValidationError(`unsupported source model: ${invalid.model}`);
  }
  return commitAnalyticPlanBatch(grant, request);
}
