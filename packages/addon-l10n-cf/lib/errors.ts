/** Typed failures of the Central African Republic localization data surface. */
export type CfDataErrorCode =
  | 'unknown_chart'
  | 'unknown_tax'
  | 'unknown_tax_group'
  | 'unknown_fiscal_position'
  | 'unknown_template_default_target';

/** A Central African Republic bundle, report or chart-template default is inconsistent with the source data. */
export class CfDataError extends Error {
  readonly code: CfDataErrorCode;

  constructor(code: CfDataErrorCode, message: string) {
    super(message);
    this.name = 'CfDataError';
    this.code = code;
  }
}
