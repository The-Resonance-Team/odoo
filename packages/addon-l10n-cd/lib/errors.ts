/** Error raised when l10n_cd deployment data is inconsistent. */
export type CdDataErrorCode =
  | 'unknown_chart_template'
  | 'unknown_template_default_target'
  | 'unknown_report_reference';

export class CdDataError extends Error {
  readonly code: CdDataErrorCode;

  constructor(code: CdDataErrorCode, message: string) {
    super(message);
    this.name = 'CdDataError';
    this.code = code;
  }
}
