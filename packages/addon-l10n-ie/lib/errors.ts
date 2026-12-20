/** Stable failure codes for the IE bundle invariants. */
export type IeDataErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_account_tag'
  | 'unknown_report_reference';

/** A fail-closed error raised when the shipped IE data disagrees with itself. */
export class IeDataError extends Error {
  readonly code: IeDataErrorCode;

  constructor(code: IeDataErrorCode, message: string) {
    super(message);
    this.name = 'IeDataError';
    this.code = code;
  }
}
