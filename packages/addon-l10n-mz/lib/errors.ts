export type MzDataErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_account_xmlid'
  | 'unknown_report_line_code';

/** A failure of the MZ data surfaces: a bundle or report reference does not resolve. */
export class MzDataError extends Error {
  constructor(
    readonly code: MzDataErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MzDataError';
  }
}
