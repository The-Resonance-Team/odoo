/** Fail-closed errors raised by the migration tracer entrypoint. */
export class MigrationPreflightError extends Error {
  override readonly name = 'MigrationPreflightError';
}

export class MigrationOwnershipError extends Error {
  override readonly name = 'MigrationOwnershipError';
}

export class MigrationConflictError extends Error {
  override readonly name = 'MigrationConflictError';
}

export class MigrationVerificationRequiredError extends Error {
  override readonly name = 'MigrationVerificationRequiredError';
}

export class MigrationBatchChangedError extends Error {
  override readonly name = 'MigrationBatchChangedError';
}

export class MigrationValidationError extends Error {
  override readonly name = 'MigrationValidationError';
}
