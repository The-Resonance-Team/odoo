/** Public migration tracer seam: owned fixtures, concrete plan writes, checkpoints. */

export { commitAnalyticPlanBatch } from '../migration/run';
export type {
  MigrationBatch,
  MigrationItem,
  MigrationMapping,
  MigrationRequest,
  MigrationResult,
  MigrationSource,
  MigrationTarget,
  MigrationTargetMode,
} from '../migration/contract';
export {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationOwnershipError,
  MigrationPreflightError,
  MigrationValidationError,
  MigrationVerificationRequiredError,
} from '../migration/errors';
