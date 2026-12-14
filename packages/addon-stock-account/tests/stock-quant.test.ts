import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeCostMethod, computeQuantValue, shouldExcludeOwnerFromValuation } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_quant.py.
const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

describe('computeCostMethod (stock_quant.py:27-36)', () => {
  test('the product category cost method wins over the company method', () => {
    expect(computeCostMethod({ categoryCostMethod: 'fifo', companyCostMethod: 'average' })).toBe(
      'fifo',
    );
  });

  test('an unset category falls back to the company cost method', () => {
    expect(computeCostMethod({ categoryCostMethod: false, companyCostMethod: 'standard' })).toBe(
      'standard',
    );
    expect(computeCostMethod({ companyCostMethod: 'average' })).toBe('average');
  });
});

describe('shouldExcludeOwnerFromValuation (stock_quant.py:38-45)', () => {
  test('an unowned quant is valued', () => {
    expect(shouldExcludeOwnerFromValuation({ ownerId: null, companyPartnerId: 7n })).toBe(false);
  });

  test('stock owned by the company partner is valued', () => {
    expect(shouldExcludeOwnerFromValuation({ ownerId: 7n, companyPartnerId: 7n })).toBe(false);
  });

  test('third-party owned stock is consigned and excluded', () => {
    // test_stockvaluation.py:3574-3585: a vendor-owned quant is worth 0.
    expect(shouldExcludeOwnerFromValuation({ ownerId: 9n, companyPartnerId: 7n })).toBe(true);
  });
});

describe('computeQuantValue (stock_quant.py:47-65)', () => {
  const base = {
    hasLocation: true,
    hasProduct: true,
    locationValued: true,
    excludedForValuation: false,
    quantity: 1,
    uom: unit,
    digits: 2,
    lotValuated: false,
    productQuantity: 1,
    productValue: 10,
  };

  test('a regular quant is quantity times the valuation unit cost', () => {
    // test_stockvaluation.py:3574-3585: 1 unit at 10 is worth 10.
    expect(computeQuantValue(base)).toBe(10);
  });

  test('a consigned quant is worth zero', () => {
    // test_stockvaluation.py:3574-3585: the vendor-owned quant is worth 0.
    expect(computeQuantValue({ ...base, excludedForValuation: true })).toBe(0);
  });

  test('an unvalued location is worth zero', () => {
    expect(computeQuantValue({ ...base, locationValued: false })).toBe(0);
  });

  test('a missing location or product is worth zero', () => {
    expect(computeQuantValue({ ...base, hasLocation: false })).toBe(0);
    expect(computeQuantValue({ ...base, hasProduct: false })).toBe(0);
  });

  test('a zero quantity is worth zero at the product UoM precision', () => {
    expect(computeQuantValue({ ...base, quantity: 0 })).toBe(0);
    // 0.001 rounds to zero at 2 digits.
    expect(computeQuantValue({ ...base, quantity: 0.001 })).toBe(0);
  });

  test('the value is prorated by the valued quantity', () => {
    // 2 on hand against 4 valued units worth 20 -> 2 * 20 / 4.
    expect(computeQuantValue({ ...base, quantity: 2, productQuantity: 4, productValue: 20 })).toBe(
      10,
    );
  });

  test('a lot-valuated product uses the lot quantity and value', () => {
    expect(
      computeQuantValue({
        ...base,
        lotValuated: true,
        lotQuantity: 4,
        lotValue: 20,
        productQuantity: undefined,
        productValue: undefined,
      }),
    ).toBe(5);
  });

  test('a zero valued quantity leaves the quant at zero', () => {
    expect(computeQuantValue({ ...base, productQuantity: 0 })).toBe(0);
    // 0.001 is zero at 2 digits.
    expect(computeQuantValue({ ...base, productQuantity: 0.001 })).toBe(0);
  });

  test('the valued quantity and value must be resolved first', () => {
    expect(() =>
      computeQuantValue({ ...base, productQuantity: undefined, productValue: undefined }),
    ).toThrow('valued quantity and total value are required');
  });
});
