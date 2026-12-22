/** Stable, typed failures for inconsistent TN bundle references. */
export type TnDataErrorCode = 'unknown_template_default_target' | 'unknown_tax_account';

/**
 * Thrown when a TN chart default or a tax repartition line names a record the
 * bundle does not contain, instead of returning a dangling reference.
 */
export class TnDataError extends Error {
  readonly code: TnDataErrorCode;

  constructor(code: TnDataErrorCode, message: string) {
    super(message);
    this.name = 'TnDataError';
    this.code = code;
  }
}
