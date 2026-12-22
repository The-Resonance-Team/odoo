/** Stable error codes of the Togo localization port. */
export type TgChartErrorCode =
  | 'unknown_chart_template'
  | 'unknown_tax_reference'
  | 'unknown_tax_group_reference'
  | 'unknown_fiscal_position_reference'
  | 'unknown_report_line';

/** Typed error raised when a template reference cannot be resolved. */
export class TgChartError extends Error {
  readonly code: TgChartErrorCode;

  constructor(code: TgChartErrorCode, message: string) {
    super(message);
    this.name = 'TgChartError';
    this.code = code;
  }
}
