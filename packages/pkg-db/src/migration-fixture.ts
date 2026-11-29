/** Public owner-controlled disposable PostgreSQL fixture entrypoint. */

export {
  createMigrationFixture,
  renewMigrationGrant,
  stopMigrationFixture,
} from '../migration/fixture';
export { readMigrationCatalog } from '../migration/catalog';
export { checkMigrationDrift } from '../migration/drift';
export { createLegacyEvidenceFixture } from '../migration/legacy-fixture';
export {
  EXPECTED_MIGRATIONS,
  assertMigrationInventory,
  assertMigrationInventoryAt,
  historyThrough,
  migrationSql,
} from '../migration/inventory';
export type { FixtureGrant } from '../migration/fixture';
export type { MigrationCatalog } from '../migration/catalog';
