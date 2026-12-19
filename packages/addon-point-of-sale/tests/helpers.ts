// Shared builders for the point-of-sale tests. Expected values are
// transcribed from the Odoo 20 source cited in each test file; this module
// holds no expectation.
import type {
  CompanyInput,
  CurrencyInput,
  GroupTaxInput,
  TaxGroupInput,
  TaxInput,
} from '@odoo/pkg-tax';

export const currency: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };

export const company: CompanyInput = {
  currency,
  taxCalculationRoundingMethod: 'round_per_line',
};

export const taxGroup: TaxGroupInput = {
  id: 1,
  name: 'Tax 10%',
  sequence: 1,
  precedingSubtotal: null,
  posReceiptLabel: null,
};

export function tax(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    id: 1,
    sequence: 1,
    amount: 10,
    amountType: 'percent',
    includeBaseAmount: false,
    taxGroup,
    ...overrides,
  };
}

export function includedTax(overrides: Partial<TaxInput> = {}): TaxInput {
  return tax({ priceIncludeOverride: 'tax_included', ...overrides });
}

export function groupTax(
  children: readonly TaxInput[],
  overrides: Partial<GroupTaxInput> = {},
): GroupTaxInput {
  return { id: 9, sequence: 1, amountType: 'group', children, ...overrides };
}
