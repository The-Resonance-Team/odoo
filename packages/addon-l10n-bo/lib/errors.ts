/**
 * Errors raised by the Bolivia chart-template surface.
 *
 * `unknown_template_default_target` is the fail-closed check of the template
 * defaults: an xmlid the BO bundle does not contain never becomes a dangling
 * default. `default_tax_type_mismatch` mirrors the company constraint that the
 * default sale tax is a sale tax and the default purchase tax a purchase tax
 * (company.py:455-460). `invalid_code_digits` rejects a code_digits that is not
 * a non-negative integer before Odoo's padding is applied.
 */
export type BoTemplateErrorCode =
  | 'unknown_template_default_target'
  | 'default_tax_type_mismatch'
  | 'invalid_code_digits';

export class BoTemplateError extends Error {
  readonly code: BoTemplateErrorCode;

  constructor(code: BoTemplateErrorCode, message: string) {
    super(message);
    this.name = 'BoTemplateError';
    this.code = code;
  }
}
