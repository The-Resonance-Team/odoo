/** Typed errors of the Finnish localization port. */
export type FiErrorCode =
  | 'invoice_number_without_digits'
  | 'invalid_check_digit_base'
  | 'unknown_template_default_target';

/**
 * Error carrying a stable code. The messages of the reference-number errors are
 * Odoo's en_US msgids; the Odoo UserError is replaced by a typed throw.
 */
export class FiError extends Error {
  readonly code: FiErrorCode;

  constructor(code: FiErrorCode, message: string) {
    super(message);
    this.name = 'FiError';
    this.code = code;
  }
}
