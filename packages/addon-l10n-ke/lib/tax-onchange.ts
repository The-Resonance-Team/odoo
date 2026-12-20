/**
 * `account.tax` onchange that clears the KRA item code when the tax amount
 * changes. The caller owns the record and writes the returned value.
 * Source: addons/l10n_ke/models/account_tax.py:14-19.
 */
export function keShouldResetItemCode(originAmount: number, amount: number): boolean {
  return originAmount !== amount;
}

/**
 * The item code after an amount change: Odoo assigns `None` when
 * `_origin.amount != amount`, otherwise the field keeps its current value.
 * Source: addons/l10n_ke/models/account_tax.py:17-19.
 */
export function keItemCodeAfterAmountChange<T>(
  originAmount: number,
  amount: number,
  itemCode: T,
): T | null {
  return keShouldResetItemCode(originAmount, amount) ? null : itemCode;
}
