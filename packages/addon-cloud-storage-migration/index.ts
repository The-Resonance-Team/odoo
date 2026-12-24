// Public entry point: pure ports of Odoo 20 cloud_storage_migration behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// models, the report SQL view, the cron loop, the HTTP upload and the views
// are not ported; docs/diff/cloud_storage_migration.md maps every method to
// ported, gap or out of scope.

export type {
  AttachmentMigrationError,
  AttachmentMigrationErrorCode,
  AttachmentMigrationInput,
  AttachmentMigrationWriteValues,
  UploadStatusInput,
} from './lib/attachment';
export {
  checkUploadStatus,
  getMigrationWriteValues,
  validateAttachmentMigration,
} from './lib/attachment';

export { isModelToMigrate, joinModelNames, parseModelNames, splitModelNames } from './lib/models';

export type { AttachmentRelationField } from './lib/report';
export { computeMigrationProgress, computeResModelName, hasAttachmentRelation } from './lib/report';

export type {
  BatchFileDecision,
  BatchFileInput,
  MaxAttachmentIdPlan,
  MigrationCandidateInput,
  MigrationConfiguration,
  MigrationConfigurationErrorCode,
  MigrationConfigurationResult,
  MigrationParameterValues,
  MigrationTimeLimitInput,
  ModelSelectionInput,
} from './lib/migration';
export {
  ATTACHMENT_MIN_AGE_DAYS,
  DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
  DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE,
  DEFAULT_MIGRATION_MAX_FILE_SIZE,
  DEFAULT_MIGRATION_TIME_LIMIT,
  computeMigrationTimeLimit,
  isMigrationCandidate,
  isOlderThanMinAge,
  matchesModelSelection,
  planBatchFile,
  resolveMaxAttachmentId,
  resolveMigrationConfiguration,
} from './lib/migration';

export type { ConfigurationParameterDomain, ConfigurationWindowAction } from './lib/settings';
export {
  CONFIGURATION_PARAMETER_KEYS,
  buildConfigurationAction,
  computeAllModelIds,
  computeMessageModelIds,
} from './lib/settings';
