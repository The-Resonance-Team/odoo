import { describe, expect, test } from 'bun:test';

import { computeApplyOnProductIds, computeCostLineProductOnchange } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// onchange_product_id at :323-330, _compute_apply_on_product_ids at :331-336.

describe('computeCostLineProductOnchange (onchange_product_id, :323-330)', () => {
  const base = {
    productName: 'Transportation Cost',
    productStandardPrice: 12.5,
    productSplitMethodLandedCost: 'by_weight' as const,
    currentSplitMethod: 'equal' as const,
    expenseAccountId: 42n,
  };

  test('the product split method wins over the current one', () => {
    expect(computeCostLineProductOnchange(base)).toEqual({
      name: 'Transportation Cost',
      splitMethod: 'by_weight',
      priceUnit: 12.5,
      accountId: 42n,
    });
  });

  test('without a product default the current method is kept', () => {
    expect(
      computeCostLineProductOnchange({
        ...base,
        productSplitMethodLandedCost: null,
        currentSplitMethod: 'by_volume',
      }).splitMethod,
    ).toBe('by_volume');
  });

  test('without either method the split is equal', () => {
    expect(
      computeCostLineProductOnchange({
        ...base,
        productSplitMethodLandedCost: null,
        currentSplitMethod: null,
      }).splitMethod,
    ).toBe('equal');
  });

  test('an unset standard price gives 0 and an unset name an empty string', () => {
    const result = computeCostLineProductOnchange({
      ...base,
      productName: null,
      productStandardPrice: 0,
    });
    expect(result.name).toBe('');
    expect(result.priceUnit).toBe(0);
  });
});

describe('computeApplyOnProductIds (_compute_apply_on_product_ids, :331-336)', () => {
  test('the stored ids and the product defaults are unioned, then filtered to allowed', () => {
    expect(
      computeApplyOnProductIds({
        currentIds: [1n],
        productLandedCostOnProductIds: [2n],
        allowedProductIds: [1n, 2n, 3n],
      }),
    ).toEqual([1n, 2n]);
  });

  test('a product outside the targeted moves is dropped', () => {
    expect(
      computeApplyOnProductIds({
        currentIds: [3n],
        productLandedCostOnProductIds: [2n],
        allowedProductIds: [1n],
      }),
    ).toEqual([]);
  });

  test('duplicates are kept once', () => {
    expect(
      computeApplyOnProductIds({
        currentIds: [1n],
        productLandedCostOnProductIds: [1n, 2n],
        allowedProductIds: [1n, 2n],
      }),
    ).toEqual([1n, 2n]);
  });

  test('nothing set stays empty', () => {
    expect(
      computeApplyOnProductIds({
        currentIds: [],
        productLandedCostOnProductIds: [],
        allowedProductIds: [1n],
      }),
    ).toEqual([]);
  });
});
