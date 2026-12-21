/**
 * Errors raised when an l10n_ar decision cannot be applied.
 *
 * Odoo raises `UserError`, `ValidationError` or `RedirectWarning` from the
 * ORM. The port returns or throws this typed error instead, keeping the
 * English message Odoo uses, so a caller can map it to its own HTTP/UI
 * error. Translations are not ported.
 */
export type L10nArErrorCode =
  | 'invalid_document_number'
  | 'invalid_import_dispatch_number'
  | 'missing_company_responsibility'
  | 'unknown_responsibility_code'
  | 'invalid_pos_number'
  | 'invalid_pos_system'
  | 'vat_required'
  | 'multiple_vat_taxes'
  | 'vat_not_applicable_required'
  | 'vat_tax_required'
  | 'unknown_template_default_target';

export class L10nArError extends Error {
  readonly code: L10nArErrorCode;

  constructor(code: L10nArErrorCode, message: string) {
    super(message);
    this.name = 'L10nArError';
    this.code = code;
  }
}
