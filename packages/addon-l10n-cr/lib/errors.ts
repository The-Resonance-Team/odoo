/** Stable error codes of the Costa Rica localization data helpers. */
export type CrDataErrorCode =
  | 'unknown_template_default_target'
  | 'default_tax_type_mismatch'
  | 'invalid_account_code';

/** Typed failure of a pure l10n_cr helper; the message keeps the Odoo detail. */
export class CrDataError extends Error {
  readonly code: CrDataErrorCode;

  constructor(code: CrDataErrorCode, message: string) {
    super(message);
    this.name = 'CrDataError';
    this.code = code;
  }
}
