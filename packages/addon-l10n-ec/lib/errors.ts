/**
 * Errors raised by the Ecuadorian localization ports.
 *
 * Odoo signals an invalid document number with a UserError
 * (l10n_ec/models/l10n_latam_document_type.py:35-38); this port keeps the
 * message and gives it a typed code instead of the ORM exception class.
 */
export type EcErrorCode = 'invalid_document_number' | 'unknown_template_default_target';

export class EcUserError extends Error {
  readonly code: EcErrorCode;

  constructor(code: EcErrorCode, message: string) {
    super(message);
    this.name = 'EcUserError';
    this.code = code;
  }
}

export function invalidDocumentNumber(displayName: string): EcUserError {
  return new EcUserError(
    'invalid_document_number',
    `Ecuadorian Document ${displayName} must be like 001-001-123456789`,
  );
}
