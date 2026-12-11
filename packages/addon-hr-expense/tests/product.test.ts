import { describe, expect, test } from 'bun:test';

import {
  computeAccountId,
  computeAnalyticDistribution,
  computeExpenseValsFromStandardPrice,
  computeFromProduct,
  computeTaxIds,
  computeUomId,
  getStandardPriceUpdateWarning,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), the product computes :509-518, :720-726, :858-874, :932-942.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:488-511
// (test_corner_case_defaults_values_from_product) and :79-84 (main flow).

describe('computeFromProduct (_compute_from_product, :509-513)', () => {
  const base = {
    productId: 10n,
    standardPrice: 800,
    companyCurrencyRounding: 0.01,
    supplierTaxes: [] as { id: number; companyId: bigint | null }[],
    companyId: 1n,
  };

  test('a standard price that rounds to zero is no cost', () => {
    // res.currency.is_zero: the rounding is the company currency's.
    expect(computeFromProduct(base).productHasCost).toBe(true);
    expect(computeFromProduct({ ...base, standardPrice: 0 }).productHasCost).toBe(false);
    expect(computeFromProduct({ ...base, standardPrice: 0.004 }).productHasCost).toBe(false);
    expect(computeFromProduct({ ...base, productId: null }).productHasCost).toBe(false);
  });

  test('a supplier tax belongs to the company or to no company', () => {
    // _check_company_domain(company) is company_id in [company.id, False].
    expect(
      computeFromProduct({
        ...base,
        supplierTaxes: [
          { id: 1, companyId: 1n },
          { id: 2, companyId: null },
        ],
      }).productHasTax,
    ).toBe(true);
    expect(
      computeFromProduct({ ...base, supplierTaxes: [{ id: 3, companyId: 2n }] }).productHasTax,
    ).toBe(false);
    expect(computeFromProduct({ ...base, supplierTaxes: [] }).productHasTax).toBe(false);
  });
});

describe('computeUomId (_compute_uom_id, :515-518)', () => {
  // test_expenses.py:505-507: the expense UoM is the product's.
  test('the product UoM is the expense UoM', () => {
    expect(computeUomId(12n)).toBe(12n);
    expect(computeUomId(null)).toBeNull();
  });
});

describe('computeTaxIds (_compute_tax_ids, :720-726)', () => {
  test('only the company taxes are kept, in recordset order', () => {
    // test_expenses.py:508-509: supplier_taxes_id filtered by company.
    expect(
      computeTaxIds({
        companyId: 1n,
        supplierTaxes: [
          { id: 7, companyId: 2n },
          { id: 5, companyId: 1n },
          { id: 6, companyId: null },
        ],
      }),
    ).toEqual([5, 6]);
  });

  test('without a company the record is skipped', () => {
    expect(
      computeTaxIds({ companyId: null, supplierTaxes: [{ id: 5, companyId: 1n }] }),
    ).toBeNull();
  });
});

describe('computeAccountId (_compute_account_id, :858-874)', () => {
  const base = {
    existingBillId: null as bigint | null,
    existingBillPayableAccountId: null as bigint | null,
    hasExistingBill: false,
    vendorPayableAccountId: null as bigint | null,
    companyPayableAccountId: 30n as bigint | null,
    productId: null as bigint | null,
    productExpenseAccountId: null as bigint | null,
    companyExpenseAccountId: 40n as bigint | null,
  };

  test('the existing bill payable account wins', () => {
    expect(
      computeAccountId({
        ...base,
        existingBillId: 50n,
        existingBillPayableAccountId: 31n,
        productId: 10n,
        productExpenseAccountId: 41n,
      }),
    ).toBe(31n);
  });

  test('an existing bill without payable line falls back to the company expense', () => {
    expect(
      computeAccountId({
        ...base,
        existingBillId: 50n,
        productId: 10n,
        productExpenseAccountId: 41n,
      }),
    ).toBe(40n);
  });

  test('a vendor payable account is used for an existing bill', () => {
    expect(computeAccountId({ ...base, hasExistingBill: true, vendorPayableAccountId: 32n })).toBe(
      32n,
    );
    expect(computeAccountId({ ...base, hasExistingBill: true })).toBe(30n);
  });

  // test_expenses.py:510-511: the product expense account is the account.
  test('the product expense account is used when no bill exists', () => {
    expect(computeAccountId({ ...base, productId: 10n, productExpenseAccountId: 41n })).toBe(41n);
  });

  test('the company expense account is the fallback', () => {
    expect(computeAccountId(base)).toBe(40n);
    expect(computeAccountId({ ...base, companyExpenseAccountId: null })).toBeNull();
  });
});

describe('computeAnalyticDistribution (_compute_analytic_distribution, :932-942)', () => {
  test('a non-empty distribution replaces the current one', () => {
    expect(
      computeAnalyticDistribution({
        distribution: { '1': 100 },
        currentDistribution: { '2': 50 },
      }),
    ).toEqual({ '1': 100 });
  });

  test('an empty distribution keeps the current one', () => {
    expect(
      computeAnalyticDistribution({ distribution: {}, currentDistribution: { '2': 50 } }),
    ).toEqual({ '2': 50 });
    expect(
      computeAnalyticDistribution({ distribution: null, currentDistribution: null }),
    ).toBeNull();
    expect(computeAnalyticDistribution({ distribution: {}, currentDistribution: {} })).toEqual({});
  });
});

describe('getStandardPriceUpdateWarning (product_product.py:14-31)', () => {
  // test_expenses.py:761-805: a standard price change warns when draft
  // expenses use the product.
  test('no draft expense means no warning', () => {
    expect(
      getStandardPriceUpdateWarning({
        newStandardPrice: 200,
        companyCurrencyRounding: 0.01,
        undoneExpensePriceUnits: [],
      }),
    ).toBe(false);
  });

  test('one distinct price equal to the new one means no warning', () => {
    expect(
      getStandardPriceUpdateWarning({
        newStandardPrice: 100,
        companyCurrencyRounding: 0.01,
        undoneExpensePriceUnits: [100],
      }),
    ).toBe(false);
    // The company currency rounds both sides first.
    expect(
      getStandardPriceUpdateWarning({
        newStandardPrice: 100.004,
        companyCurrencyRounding: 0.01,
        undoneExpensePriceUnits: [100.001],
      }),
    ).toBe(false);
  });

  test('a different price or several distinct prices warns', () => {
    expect(
      getStandardPriceUpdateWarning({
        newStandardPrice: 200,
        companyCurrencyRounding: 0.01,
        undoneExpensePriceUnits: [100],
      }),
    ).toBe(true);
    expect(
      getStandardPriceUpdateWarning({
        newStandardPrice: 100,
        companyCurrencyRounding: 0.01,
        undoneExpensePriceUnits: [100, 100],
      }),
    ).toBe(true);
  });
});

describe('computeExpenseValsFromStandardPrice (product_product.py:33-60)', () => {
  test('a product with a cost takes the standard price', () => {
    // test_expenses.py:761-805: price_unit 200 after the product price change.
    expect(
      computeExpenseValsFromStandardPrice({
        standardPrice: 200,
        companyCurrencyRounding: 0.01,
        totalAmount: 100,
      }),
    ).toEqual({ productHasCost: true, priceUnit: 200 });
  });

  test('a product without a cost resets the quantity and keeps the total', () => {
    // test_expenses.py:797-805: quantity 1 and price_unit 1000 after the price
    // is set to 0.
    expect(
      computeExpenseValsFromStandardPrice({
        standardPrice: 0,
        companyCurrencyRounding: 0.01,
        totalAmount: 1000,
      }),
    ).toEqual({ productHasCost: false, quantity: 1, priceUnit: 1000 });
    expect(
      computeExpenseValsFromStandardPrice({
        standardPrice: 0.004,
        companyCurrencyRounding: 0.01,
        totalAmount: 1000,
      }).productHasCost,
    ).toBe(false);
  });
});
