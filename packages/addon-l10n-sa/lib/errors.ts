/**
 * Typed errors for the pure Saudi localization helpers.
 *
 * Odoo raises UserError for the invoice-date and attachment guards and
 * ValidationError for the identifier exclusivity check; `kind` keeps that
 * distinction so a caller can map it to its own error type. `code` is stable
 * for tests; `message` is the English Odoo message.
 */
export type SaErrorKind = 'user' | 'validation';

export type SaErrorCode =
  | 'future_invoice_date'
  | 'multiple_sa_identifiers'
  | 'qr_field_too_long'
  | 'unknown_template_default_target';

export class SaError extends Error {
  constructor(
    readonly kind: SaErrorKind,
    readonly code: SaErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SaError';
  }
}
