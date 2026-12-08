// Shared builders for the purchase tests. Expected values are transcribed from
// the Odoo 20 source cited in each test file; this module holds no expectation.
import type {
  BaseLineInput,
  CompanyInput,
  CurrencyInput,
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

export function baseLine(overrides: Partial<BaseLineInput> = {}): BaseLineInput {
  return {
    id: 1,
    priceUnit: 100,
    quantity: 1,
    taxes: [tax()],
    currency,
    rate: 1,
    ...overrides,
  };
}
