import { roundCurrency } from '@odoo/pkg-currency';

/** Odoo's default precision for ETA payload amounts. */
export const EDI_DEFAULT_PRECISION_DIGITS = 5;

/**
 * `account.move._l10n_eg_edi_round(amount, precision_digits=5)`
 * (l10n_eg_edi_eta/models/account_move.py:463-468): `json_float_round` is
 * `float_round` with the default HALF-UP method
 * (odoo/tools/float_utils.py:72-153,369-383). `res.currency` is not involved:
 * the precision is a plain decimal step `10 ** -precision_digits`, so
 * `roundCurrency(amount, 10 ** -precisionDigits)` is the same operation.
 *
 * l10n_eg_edi_pos calls it with the default 5 digits on every payload amount and
 * with 2 digits on the unit price
 * (l10n_eg_edi_pos/models/pos_order.py:258,260-262,280,287,317-319,195-200).
 */
export function ediRound(
  amount: number,
  precisionDigits: number = EDI_DEFAULT_PRECISION_DIGITS,
): number {
  return roundCurrency(amount, 10 ** -precisionDigits);
}
