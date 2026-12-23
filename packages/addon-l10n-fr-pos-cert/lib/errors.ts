/**
 * Errors raised by the ported French POS certification decisions.
 *
 * Each code names one Odoo `UserError` raised by the addon; the message is
 * kept identical to the translated source string so a caller can surface it.
 */
export type PosCertErrorCode =
  | 'duplicate_previous_order'
  | 'order_write_forbidden'
  | 'inalterability_overwrite'
  | 'line_write_forbidden'
  | 'order_unlink_forbidden'
  | 'fiscal_position_write_forbidden'
  | 'company_country_missing'
  | 'accounting_not_unalterable'
  | 'no_hash_integrity_orders'
  | 'closing_write_forbidden';

/** A refused certification operation, mirroring one Odoo `UserError`. */
export class PosCertError extends Error {
  readonly code: PosCertErrorCode;

  constructor(code: PosCertErrorCode, message: string) {
    super(message);
    this.name = 'PosCertError';
    this.code = code;
  }
}
