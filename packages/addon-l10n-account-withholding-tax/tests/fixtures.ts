import type { CompanyInput, CurrencyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

/** A simple currency; ids are plain numbers like pkg-tax base lines. */
export const currency = (id = 1, rounding = 0.01): CurrencyInput => ({
  id,
  rounding,
  decimalPlaces: rounding === 0.01 ? 2 : 0,
});

/** A company with the default per-line rounding. */
export const company = (overrides: Partial<CompanyInput> = {}): CompanyInput => ({
  currency: currency(1),
  taxCalculationRoundingMethod: 'round_per_line',
  ...overrides,
});

/** A percent tax with Odoo's defaults filled in. */
export const tax = (overrides: Partial<TaxInput> & { readonly id: number }): TaxInput => ({
  sequence: 1,
  amount: 0,
  amountType: 'percent',
  includeBaseAmount: false,
  ...overrides,
});

/** A withholding tax, stored as a negative percentage like Odoo. */
export const withholdingTax = (
  overrides: Partial<TaxInput> & { readonly id: number } = { id: 7 },
): TaxInput =>
  tax({
    amount: -10,
    includeBaseAmount: true,
    isWithholdingTax: true,
    ...overrides,
  });

/** A tax group with the given children. */
export const taxGroup = (
  children: readonly TaxInput[],
  overrides: Partial<GroupTaxInput> & { readonly id: number } = { id: 90 },
): GroupTaxInput => ({
  sequence: 1,
  amountType: 'group',
  children,
  ...overrides,
});
