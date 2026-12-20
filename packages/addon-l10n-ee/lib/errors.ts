/** Stable error codes of the Estonia localization package. */
export type EeErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_report_expression'
  | 'not_aggregation_expression'
  | 'unsupported_subformula'
  | 'invalid_formula';

/** A typed failure instead of an Odoo user error. */
export class EeError extends Error {
  readonly code: EeErrorCode;

  constructor(code: EeErrorCode, message: string) {
    super(message);
    this.name = 'EeError';
    this.code = code;
  }
}
