/**
 * Fail-closed error for the PH localization data surfaces.
 *
 * Odoo's ORM raises on a broken template reference; this pure port keeps only
 * the one error it needs: a chart-template default pointing at a record the
 * bundle does not contain (the `raise_if_not_found=False` miss path of
 * l10n_ph/models/template_ph.py).
 */
export type PhLocalizationErrorCode = 'unknown_template_default_target';

export class PhLocalizationError extends Error {
  readonly code: PhLocalizationErrorCode;

  constructor(code: PhLocalizationErrorCode, message: string) {
    super(message);
    this.name = 'PhLocalizationError';
    this.code = code;
  }
}
