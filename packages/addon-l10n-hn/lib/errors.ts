/**
 * Errors raised by the Honduras chart-template surface.
 *
 * `unknown_template_default_target` is the fail-closed check of the template
 * defaults: an xmlid the HN bundle does not contain never becomes a dangling
 * default. `default_tax_type_mismatch` mirrors the company constraint that the
 * default sale tax is a sale tax and the default purchase tax a purchase tax
 * (company.py:455-460).
 */
export type HnTemplateErrorCode = 'unknown_template_default_target' | 'default_tax_type_mismatch';

export class HnTemplateError extends Error {
  readonly code: HnTemplateErrorCode;

  constructor(code: HnTemplateErrorCode, message: string) {
    super(message);
    this.name = 'HnTemplateError';
    this.code = code;
  }
}
