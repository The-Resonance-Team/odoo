import type { TaxInput } from '@odoo/pkg-tax';

/**
 * A percent withholding tax as pkg-tax reads it. Odoo withholds with a
 * negative amount on the tax (a payment tax reduces what is paid), which the
 * addon negates back into a positive withheld amount.
 */
export function withholdingTax(amount: number, overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    id: 1,
    sequence: 1,
    amount,
    amountType: 'percent',
    includeBaseAmount: false,
    isWithholdingTax: true,
    countryCode: 'AR',
    ...overrides,
  };
}
