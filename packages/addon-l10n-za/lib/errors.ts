/**
 * Errors raised while resolving the South Africa chart template defaults.
 *
 * `unknown_template_default_target` is the fail-closed check: a default that
 * points at an xmlid the ZA bundle does not contain never becomes a dangling
 * reference. Odoo would fail later, when the xmlid is dereferenced.
 */
export type ZaTemplateErrorCode = 'unknown_template_default_target';

export class ZaTemplateError extends Error {
  readonly code: ZaTemplateErrorCode;

  constructor(code: ZaTemplateErrorCode, message: string) {
    super(message);
    this.name = 'ZaTemplateError';
    this.code = code;
  }
}
