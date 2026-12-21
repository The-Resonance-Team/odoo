/** Typed failures of the Cameroon localization data surface. */
export type CmDataErrorCode =
  | 'unknown_chart'
  | 'unknown_tax'
  | 'unknown_tax_group'
  | 'unknown_fiscal_position'
  | 'unknown_template_default_target';

/** A Cameroon bundle, report or chart-template default is inconsistent with the source data. */
export class CmDataError extends Error {
  readonly code: CmDataErrorCode;

  constructor(code: CmDataErrorCode, message: string) {
    super(message);
    this.name = 'CmDataError';
    this.code = code;
  }
}
