/** Typed failures of the Bahrain localization data surface. */
export type BhDataErrorCode =
  | 'unknown_account'
  | 'unknown_tax'
  | 'unknown_report'
  | 'unknown_template_default_target';

/** A Bahrain bundle, report or chart-template default is inconsistent with the source data. */
export class BhDataError extends Error {
  readonly code: BhDataErrorCode;

  constructor(code: BhDataErrorCode, message: string) {
    super(message);
    this.name = 'BhDataError';
    this.code = code;
  }
}
