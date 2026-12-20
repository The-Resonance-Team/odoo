/** Errors of the Uruguay localization port. */
export type UyErrorCode =
  | 'invalid_document_number'
  | 'invalid_identifier_format'
  | 'invalid_identifier_checksum'
  | 'unknown_template_default_target';

/** A typed failure of the pure l10n_uy port. */
export class UyError extends Error {
  constructor(
    readonly code: UyErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'UyError';
  }
}
