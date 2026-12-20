/** Typed failures of the BJ localization data surface. */
export type BjDataErrorCode = 'unknown_chart' | 'unknown_template_default_target';

/** A BJ bundle or chart-template default is inconsistent with the source data. */
export class BjDataError extends Error {
  readonly code: BjDataErrorCode;

  constructor(code: BjDataErrorCode, message: string) {
    super(message);
    this.name = 'BjDataError';
    this.code = code;
  }
}
