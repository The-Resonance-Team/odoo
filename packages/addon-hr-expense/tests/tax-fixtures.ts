// Shared values for the hr.expense compute tests. The tax shapes mirror
// addons/account/tests/common.py (percent taxes) with the hr_expense products'
// 15% purchase taxes.

import type { CompanyInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

export const USD: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };

export function company(
  currency: CurrencyInput = USD,
  method: CompanyInput['taxCalculationRoundingMethod'] = 'round_per_line',
): CompanyInput {
  return { currency, taxCalculationRoundingMethod: method };
}

export function percentTax(id: number, amount: number, extra: Partial<TaxInput> = {}): TaxInput {
  return { id, sequence: 1, amount, amountType: 'percent', includeBaseAmount: false, ...extra };
}

/** The 15% purchase tax of the Odoo expense tests (tax_purchase_a). */
export const TAX_15 = percentTax(1, 15);
/** The second 15% purchase tax (tax_purchase_b). */
export const TAX_15B = percentTax(2, 15);
