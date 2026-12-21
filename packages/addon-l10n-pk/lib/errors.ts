/**
 * Errors raised by the pure Pakistan localization ports.
 *
 * `invalid_format` is Odoo's stdnum InvalidFormat for a rejected Consumer
 * Identification (odoo/tools/partner_identifier_validation.py:83-88).
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the PK bundle does not contain never becomes a
 * dangling default (the same guard as addon-l10n-vn).
 */
export type PkErrorCode = 'invalid_format' | 'unknown_template_default_target';

export class PkError extends Error {
  readonly code: PkErrorCode;

  constructor(code: PkErrorCode, message: string) {
    super(message);
    this.name = 'PkError';
    this.code = code;
  }
}
