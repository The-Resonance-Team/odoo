/**
 * Error a Kuwait chart-template mapping can raise.
 *
 * A port device, not an Odoo behavior: Odoo resolves template xmlids against
 * the ORM and fails with a missing-record error, while this pure mapping has
 * no database and fails closed with a typed code instead.
 */
export type KwTemplateErrorCode = 'unknown_template_default_target';

/** Typed error for a KW chart-template default whose xmlid target is absent. */
export class KwTemplateError extends Error {
  constructor(
    readonly code: KwTemplateErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'KwTemplateError';
  }
}
