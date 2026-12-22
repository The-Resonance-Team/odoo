import { roundCurrency } from '@odoo/pkg-currency';

/**
 * Discount allocation of a privileged line.
 *
 * Source: l10n_ph_invoice/models/account_move_line.py:58-121
 * (`_compute_discount_allocation_needed`).
 */

export interface DiscountAllocationInput {
  readonly moveId: number;
  /** `line.currency_rate`: company currency units per line currency unit. */
  readonly currencyRate: number;
  /** `move.direction_sign`. */
  readonly directionSign: number;
  readonly specialDiscountAmount: number;
  /** `line.currency_id.rounding`. */
  readonly currencyRounding: number;
  /** `line.company_currency_id.rounding`. */
  readonly companyCurrencyRounding: number;
  readonly lineAccountId: number;
  /** `privilege.account_id`; null when the privilege has none. */
  readonly privilegeAccountId: number | null;
}

/** The grouping key of one allocation entry (Odoo's frozendict). */
export interface DiscountAllocationKey {
  readonly accountId: number;
  readonly moveId: number;
  readonly currencyRate: number;
}

/** The values of one allocation entry (Odoo's frozendict). */
export interface DiscountAllocationValues {
  readonly displayType: 'discount';
  readonly name: 'Discount';
  readonly amountCurrency: number;
  readonly balance: number;
  readonly analyticDistribution: Readonly<Record<string, number>>;
}

export type DiscountAllocationEntry = readonly [DiscountAllocationKey, DiscountAllocationValues];

export interface DiscountAllocationPlan {
  /** Odoo's `discount_allocation_needed`: false when the privilege has no account. */
  readonly needed: readonly DiscountAllocationEntry[] | false;
  readonly dirty: true;
}

/**
 * `_compute_discount_allocation_needed` (:69-121): the special discount is
 * booked out of the line account and into the privilege account, in the line
 * currency and converted at the line rate for the company currency. Odoo
 * writes the rows; the port returns them.
 */
export function discountAllocationPlan(input: DiscountAllocationInput): DiscountAllocationPlan {
  if (input.privilegeAccountId == null) {
    return { needed: false, dirty: true };
  }
  if (input.currencyRate === 0) {
    // Odoo divides by currency_rate; Python raises ZeroDivisionError.
    throw new Error('currencyRate must not be zero');
  }
  const amountCurrency = roundCurrency(
    input.directionSign * input.specialDiscountAmount,
    input.currencyRounding,
  );
  const balance = roundCurrency(amountCurrency / input.currencyRate, input.companyCurrencyRounding);
  const baseKey = { moveId: input.moveId, currencyRate: input.currencyRate };
  const values = (
    signedAmountCurrency: number,
    signedBalance: number,
  ): DiscountAllocationValues => ({
    displayType: 'discount',
    name: 'Discount',
    amountCurrency: signedAmountCurrency,
    balance: signedBalance,
    analyticDistribution: {},
  });
  return {
    needed: [
      [{ accountId: input.lineAccountId, ...baseKey }, values(amountCurrency, balance)],
      [{ accountId: input.privilegeAccountId, ...baseKey }, values(-amountCurrency, -balance)],
    ],
    dirty: true,
  };
}
