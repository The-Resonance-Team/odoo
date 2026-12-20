/** Typed failures of the BF localization data surface. */
export type BfDataErrorCode = 'unknown_chart' | 'unknown_template_default_target';

/** A BF bundle or chart-template default is inconsistent with the source data. */
export class BfDataError extends Error {
  readonly code: BfDataErrorCode;

  constructor(code: BfDataErrorCode, message: string) {
    super(message);
    this.name = 'BfDataError';
    this.code = code;
  }
}
