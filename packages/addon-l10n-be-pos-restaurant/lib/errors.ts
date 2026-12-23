/**
 * Errors raised by the Belgian POS restaurant plans.
 *
 * `record_not_found` reproduces Odoo's `env.ref` ValueError;
 * `missing_tax_tag` reproduces the RedirectWarning of the tag mapper (the
 * warning UI itself is not ported); the remaining codes are fail-closed
 * checks of malformed template input.
 */
export type BePosRestaurantErrorCode =
  | 'record_not_found'
  | 'missing_tax_tag'
  | 'orphan_template_row'
  | 'invalid_csv_literal'
  | 'missing_tax_name';

export class BePosRestaurantError extends Error {
  readonly code: BePosRestaurantErrorCode;

  constructor(code: BePosRestaurantErrorCode, message: string) {
    super(message);
    this.name = 'BePosRestaurantError';
    this.code = code;
  }
}
