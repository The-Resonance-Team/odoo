/** Stable error codes of the Chile localization data helpers. */
export type ClDataErrorCode =
  | 'unknown_template_default_target'
  | 'invalid_vat_format'
  | 'invalid_report_reference';

/** Typed failure of a pure l10n_cl helper; the message keeps the Odoo detail. */
export class ClDataError extends Error {
  readonly code: ClDataErrorCode;

  constructor(code: ClDataErrorCode, message: string) {
    super(message);
    this.name = 'ClDataError';
    this.code = code;
  }
}
