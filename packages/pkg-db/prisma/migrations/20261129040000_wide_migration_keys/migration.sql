-- Keep the original text intact. Short keys retain database uniqueness; the
-- fixture operations serialize and compare exact long keys before writing.
BEGIN;

DROP INDEX "MigrationSourceMapping_source_installation_source_model_sou_key";
CREATE UNIQUE INDEX "MigrationSourceMapping_source_installation_source_model_sou_key"
  ON "MigrationSourceMapping"("source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;
DROP INDEX "migration_source_scope_idx";
CREATE INDEX "migration_source_scope_idx"
  ON "MigrationSourceMapping"("source_installation", "source_model")
  WHERE octet_length(source_installation) + octet_length(source_model) <= 2000;

DROP INDEX "MigrationAccountMapping_source_installation_source_model_so_key";
CREATE UNIQUE INDEX "MigrationAccountMapping_source_installation_source_model_so_key"
  ON "MigrationAccountMapping"("source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;
DROP INDEX "migration_account_source_scope_idx";
CREATE INDEX "migration_account_source_scope_idx"
  ON "MigrationAccountMapping"("source_installation", "source_model")
  WHERE octet_length(source_installation) + octet_length(source_model) <= 2000;

DROP INDEX "migration_typed_scope_idx";
CREATE INDEX "migration_typed_scope_idx"
  ON "MigrationTypedEvidence"("source_installation", "scope")
  WHERE octet_length(source_installation) + octet_length(scope) <= 2000;

DROP INDEX "MigrationSourceVersion_source_installation_key";
CREATE UNIQUE INDEX "MigrationSourceVersion_source_installation_key"
  ON "MigrationSourceVersion"("source_installation")
  WHERE octet_length(source_installation) <= 2000;

DROP INDEX "MigrationRunDescriptor_source_installation_scope_key";
CREATE UNIQUE INDEX "MigrationRunDescriptor_source_installation_scope_key"
  ON "MigrationRunDescriptor"("source_installation", "scope")
  WHERE octet_length(source_installation) + octet_length(scope) <= 2000;

DROP INDEX "MigrationBlockedScope_source_installation_scope_source_mode_key";
CREATE UNIQUE INDEX "MigrationBlockedScope_source_installation_scope_source_mode_key"
  ON "MigrationBlockedScope"("source_installation", "scope", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(scope) + octet_length(source_model) + octet_length(source_record_id) <= 2000;
DROP INDEX "migration_blocked_scope_idx";
CREATE INDEX "migration_blocked_scope_idx"
  ON "MigrationBlockedScope"("source_installation", "scope")
  WHERE octet_length(source_installation) + octet_length(scope) <= 2000;

DROP INDEX "MigrationCheckpointIdentity_checkpoint_id_source_installati_key";
CREATE UNIQUE INDEX "MigrationCheckpointIdentity_checkpoint_id_source_installati_key"
  ON "MigrationCheckpointIdentity"("checkpoint_id", "source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;
DROP INDEX "migration_checkpoint_identity_idx";
CREATE INDEX "migration_checkpoint_identity_idx"
  ON "MigrationCheckpointIdentity"("source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;

DROP INDEX "MigrationCheckpoint_source_installation_scope_batch_key_key";
CREATE UNIQUE INDEX "MigrationCheckpoint_source_installation_scope_batch_key_key"
  ON "MigrationCheckpoint"("source_installation", "scope", "batch_key")
  WHERE octet_length(source_installation) + octet_length(scope) + octet_length(batch_key) <= 2000;
DROP INDEX "migration_checkpoint_scope_idx";
CREATE INDEX "migration_checkpoint_scope_idx"
  ON "MigrationCheckpoint"("source_installation", "scope")
  WHERE octet_length(source_installation) + octet_length(scope) <= 2000;

COMMIT;
