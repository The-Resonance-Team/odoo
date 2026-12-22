/**
 * account.move.line port of l10n_sa/models/account_move_line.py:7-11.
 */
export interface MoveLineDiscountInput {
  readonly quantity: number;
  readonly priceUnit: number;
  readonly priceSubtotal: number;
}

/**
 * _get_discount_amount: the difference between the untaxed list amount and the
 * stored subtotal, or 0 when the line has no quantity (Odoo's `if not
 * self.quantity` also covers a falsy 0).
 */
export function getDiscountAmount(line: MoveLineDiscountInput): number {
  if (!line.quantity) return 0;
  return line.priceUnit * line.quantity - line.priceSubtotal;
}
