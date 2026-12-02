import { commitResPartnerBatch } from '@odoo/pkg-db/migration';
import type { MigrationPartnerRequest, MigrationPartnerResult } from '@odoo/pkg-db/migration';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';

/** Synthetic root contacts only; no company importer or resolver. */
export async function migrateResPartnerBatch(
  grant: FixtureGrant,
  request: MigrationPartnerRequest,
): Promise<MigrationPartnerResult> {
  return commitResPartnerBatch(grant, request);
}
