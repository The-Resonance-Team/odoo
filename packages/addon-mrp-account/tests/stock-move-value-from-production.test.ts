import { describe, expect, test } from 'bun:test';

import { computeValueFromProduction } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/stock_move.py:25-52.
// Odoo cases: test_valuation_operation.py (byproduct cost share and finished
// value) and test_valuation_layers.py:94-113 (finished revaluation).

const base = {
  isMainProduct: true,
  quantity: 10,
  rawMovesValue: 100,
  workorderCost: 20,
  extraCost: 2,
  mainQuantity: 10,
  byproductCostShare: 10,
  selfCostShare: 12,
  valuedQuantity: 8,
};

describe('computeValueFromProduction (stock_move.py:25-52)', () => {
  test('the main product gets the total cost minus the byproduct shares', () => {
    // total = 100 + 20 + 2 * 10 = 140; share 90%; quantity 10 over output 10.
    expect(computeValueFromProduction(base)).toEqual({ value: 126, quantity: 10 });
  });

  test('a byproduct gets its own share of the total cost', () => {
    // 140 * 12% * 4 / 8 valued units.
    expect(computeValueFromProduction({ ...base, isMainProduct: false, quantity: 4 })).toEqual({
      value: 8.4,
      quantity: 4,
    });
  });

  test('no output quantity gives no value', () => {
    expect(
      computeValueFromProduction({ ...base, isMainProduct: false, valuedQuantity: 0 }),
    ).toEqual({ value: 0, quantity: 10 });
  });

  test('the main cost share is rounded at four digits', () => {
    // 1 - 13.333% = 0.86667 -> 0.8667.
    const result = computeValueFromProduction({
      ...base,
      quantity: 1,
      mainQuantity: 1,
      workorderCost: 0,
      extraCost: 0,
      byproductCostShare: 13.333,
    });
    expect(result.value).toBeCloseTo(86.67, 8);
  });
});
