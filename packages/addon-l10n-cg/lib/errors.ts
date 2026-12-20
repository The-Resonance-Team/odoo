/** Typed data errors of the Congo localization bundle. */

export type CgDataErrorCode =
  | 'unknown_chart_template'
  | 'unknown_template_default_target'
  | 'unknown_report_reference';

/** A malformed or unreferenced value in the CG template data or report. */
export class CgDataError extends Error {
  readonly code: CgDataErrorCode;

  constructor(code: CgDataErrorCode, message: string) {
    super(message);
    this.name = 'CgDataError';
    this.code = code;
  }
}
