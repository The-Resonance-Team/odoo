/** Stable failure codes for the AU bundle invariants. */
export type AuDataErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_account_tag'
  | 'unknown_report_reference';

/** A fail-closed error raised when the shipped AU data disagrees with itself. */
export class AuDataError extends Error {
  readonly code: AuDataErrorCode;

  constructor(code: AuDataErrorCode, message: string) {
    super(message);
    this.name = 'AuDataError';
    this.code = code;
  }
}
