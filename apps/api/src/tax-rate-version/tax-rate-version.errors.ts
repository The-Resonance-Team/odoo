export type TaxRateVersionSplitErrorCode =
  | 'invalid_request'
  | 'confirmation_required'
  | 'tax_not_found'
  | 'company_scope_mismatch'
  | 'no_versions'
  | 'unsupported_preview'
  | 'preview_out_of_domain'
  | 'invalid_date'
  | 'invalid_version'
  | 'unrepresentable_amount'
  | 'stale_preview'
  | 'constraint_violation'
  | 'database_error';

export class TaxRateVersionSplitError extends Error {
  readonly code: TaxRateVersionSplitErrorCode;

  constructor(code: TaxRateVersionSplitErrorCode, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'TaxRateVersionSplitError';
    this.code = code;
  }
}

export function fail(code: TaxRateVersionSplitErrorCode, message: string, cause?: unknown): never {
  throw new TaxRateVersionSplitError(code, message, cause);
}
