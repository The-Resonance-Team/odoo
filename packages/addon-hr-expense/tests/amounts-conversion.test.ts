import { describe, expect, test } from 'bun:test';

import {
  computePriceUnit,
  computeTaxAmount,
  computeTotalAmount,
  type TotalAmountUnchanged,
} from '@odoo/addon-hr-expense';

import { company, TAX_15, USD } from './tax-fixtures';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee). Odoo cases: addons/hr_expense/tests/test_expenses.py.

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };
const changed: TotalAmountUnchanged = {
  currency: false,
  totalAmountCurrency: false,
  date: false,
  company: false,
};
const unchanged: TotalAmountUnchanged = {
  currency: true,
  totalAmountCurrency: true,
  date: true,
  company: true,
};

describe('computeTotalAmount (_compute_total_amount, :587-653)', () => {
  // test_expenses.py:386-391: 1000 HRK at rate 0.5 is 500; a manual 3000.
  test('a foreign currency total converts at the default rate', () => {
    expect(
      computeTotalAmount({
        companyId: 1n,
        isMultipleCurrency: true,
        totalAmountCurrency: 1000,
        defaultRate: 0.5,
        unchanged: changed,
        taxes: [TAX_15],
        currency: { ...USD, id: 2 },
        company: company(),
        rate: 0.5,
      }),
    ).toBe(500);
  });

  test('an overridden rate reconverts the same currency total', () => {
    // test_expenses.py:389-391: the third expense forces a rate of 1:3.
    expect(
      computeTotalAmount({
        companyId: 1n,
        isMultipleCurrency: true,
        totalAmountCurrency: 1000,
        defaultRate: 3,
        unchanged: changed,
        taxes: [TAX_15],
        currency: { ...USD, id: 2 },
        company: company(),
        rate: 0.5,
      }),
    ).toBe(3000);
  });

  test('unchanged inputs leave the total untouched', () => {
    expect(
      computeTotalAmount({
        companyId: 1n,
        isMultipleCurrency: true,
        totalAmountCurrency: 1000,
        defaultRate: 0.5,
        unchanged,
        taxes: [TAX_15],
        currency: { ...USD, id: 2 },
        company: company(),
        rate: 0.5,
      }),
    ).toBeNull();
  });

  test('the company currency copies the currency total', () => {
    expect(
      computeTotalAmount({
        companyId: 1n,
        isMultipleCurrency: false,
        totalAmountCurrency: 1000,
        defaultRate: 0.5,
        unchanged: changed,
        taxes: [TAX_15],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBe(1000);
  });

  test('without a company nothing is assigned', () => {
    expect(
      computeTotalAmount({
        companyId: null,
        isMultipleCurrency: false,
        totalAmountCurrency: 1000,
        defaultRate: 1,
        unchanged: changed,
        taxes: [],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBeNull();
  });
});

describe('computeTaxAmount (_compute_tax_amount, :768-796)', () => {
  test('the company currency copies the currency amounts', () => {
    expect(
      computeTaxAmount({
        companyId: 1n,
        isMultipleCurrency: false,
        totalAmount: 500,
        taxAmountCurrency: 65.22,
        untaxedAmountCurrency: 434.78,
        taxes: [TAX_15],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toEqual({ taxAmount: 65.22, untaxedAmount: 434.78 });
  });

  test('a foreign currency recomputes from the company total', () => {
    const result = computeTaxAmount({
      companyId: 1n,
      isMultipleCurrency: true,
      totalAmount: 500,
      taxAmountCurrency: 65.22,
      untaxedAmountCurrency: 434.78,
      taxes: [TAX_15],
      currency: { ...USD, id: 2 },
      company: company(),
      rate: 0.5,
    });
    expect(result?.taxAmount).toBeCloseTo(65.22, 2);
    expect(result?.untaxedAmount).toBe(434.78);
  });

  test('removing the taxes zeroes the tax amount', () => {
    // test_expenses.py:430-441: after clearing tax_ids, tax_amount is 0.
    const result = computeTaxAmount({
      companyId: 1n,
      isMultipleCurrency: true,
      totalAmount: 500,
      taxAmountCurrency: 0,
      untaxedAmountCurrency: 500,
      taxes: [],
      currency: { ...USD, id: 2 },
      company: company(),
      rate: 0.5,
    });
    expect(result).toEqual({ taxAmount: 0, untaxedAmount: 500 });
  });

  test('without a company nothing is assigned', () => {
    expect(
      computeTaxAmount({
        companyId: null,
        isMultipleCurrency: false,
        totalAmount: 0,
        taxAmountCurrency: 0,
        untaxedAmountCurrency: 0,
        taxes: [],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBeNull();
  });
});

describe('computePriceUnit (_compute_price_unit, :798-824)', () => {
  test('a zero quantity divides by one', () => {
    // test_expenses.py:218-228 (test_expense_no_cost_product_zero_quantity).
    expect(
      computePriceUnit({
        state: 'draft',
        companyId: 1n,
        needsProductPriceComputation: false,
        standardPrice: 0,
        productUom: unit,
        expenseUom: null,
        totalAmount: 100,
        quantity: 0,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(100);
  });

  test('a product with cost uses its standard price in the expense UoM', () => {
    // product._price_compute('standard_price', uom=product_uom_id)
    // (product_product.py:1355-1384): 800 units convert to dozens.
    expect(
      computePriceUnit({
        state: 'draft',
        companyId: 1n,
        needsProductPriceComputation: true,
        standardPrice: 800,
        productUom: unit,
        expenseUom: dozen,
        totalAmount: 100,
        quantity: 1,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(9600);
  });

  test('the company currency rounding applies to the total over quantity', () => {
    expect(
      computePriceUnit({
        state: 'draft',
        companyId: 1n,
        needsProductPriceComputation: false,
        standardPrice: 0,
        productUom: unit,
        expenseUom: null,
        totalAmount: 100,
        quantity: 3,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(33.33);
  });

  test('only a draft expense with a company is computed', () => {
    const base = {
      companyId: 1n,
      needsProductPriceComputation: false,
      standardPrice: 0,
      productUom: unit,
      expenseUom: null,
      totalAmount: 100,
      quantity: 1,
      companyCurrencyRounding: 0.01,
    };
    expect(computePriceUnit({ ...base, state: 'submitted' })).toBeNull();
    expect(computePriceUnit({ ...base, state: 'draft', companyId: null })).toBeNull();
  });
});
