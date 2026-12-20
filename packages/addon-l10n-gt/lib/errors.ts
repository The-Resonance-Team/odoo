/**
 * Stable error codes of the Guatemala localization.
 *
 * `invalid_format` and `invalid_checksum` mirror the stdnum exceptions the
 * Odoo source raises (InvalidFormat / InvalidChecksum,
 * l10n_gt/tools/partner_identifiers.py:4, :18, :21).
 */
export type GtErrorCode = 'invalid_format' | 'invalid_checksum' | 'unknown_template_default_target';

/** Typed error carrying a stable code the caller can switch on. */
export class GtError extends Error {
  readonly code: GtErrorCode;

  constructor(code: GtErrorCode, message: string) {
    super(message);
    this.name = 'GtError';
    this.code = code;
  }
}
