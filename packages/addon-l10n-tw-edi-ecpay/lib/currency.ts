/**
 * Currency decision of the ECPay invoice flow.
 *
 * l10n_tw_edi_ecpay/models/account_move.py:371-379
 * `_l10n_tw_edi_convert_currency_to_twd`.
 */

/**
 * TWD amounts are returned unchanged; any other currency is converted by the
 * caller's converter (Odoo: `currency_id._convert(..., round=False)`, which is
 * pkg-currency plus the account rate tables, not this package).
 */
export function convertToTwd(
  amount: number,
  currencyName: string,
  convert: (amount: number) => number,
): number {
  if (currencyName === 'TWD') {
    return amount;
  }
  return convert(amount);
}
