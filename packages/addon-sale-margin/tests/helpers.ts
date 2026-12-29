// Shared builders for the sale_margin tests. Expected values are transcribed
// from Odoo 20's addons/sale_margin/tests/test_sale_margin.py; this module
// holds no expectation.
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
  name: 'Tax Group A',
  sequence: 1,
  precedingSubtotal: null,
  posReceiptLabel: null,
};

export function tax(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    id: 1,
    sequence: 1,
    amount: 50,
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
    taxes: [],
    currency,
    rate: 1,
    ...overrides,
  };
}
