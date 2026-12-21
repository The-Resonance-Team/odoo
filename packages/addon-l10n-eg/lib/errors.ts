/**
 * Typed failures of the Egypt localization port.
 *
 * The Odoo sources fail through Python exceptions (a KeyError for an unknown
 * EDI type, a missing record for a dangling template reference); the rewrite
 * keeps the same fail-closed behavior with a typed error.
 */
export type EgLocalizationErrorCode = 'unknown_template_default_target' | 'unknown_edi_type';

export class EgLocalizationError extends Error {
  readonly code: EgLocalizationErrorCode;

  constructor(code: EgLocalizationErrorCode, message: string) {
    super(message);
    this.name = 'EgLocalizationError';
    this.code = code;
  }
}
