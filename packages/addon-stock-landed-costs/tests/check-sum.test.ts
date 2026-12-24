import { describe, expect, test } from 'bun:test';

import { checkAdjustmentSum } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// _check_sum at lines 279-294.

const priceUnits = new Map<bigint, number>([
  [1n, 10],
  [2n, 5],
]);

describe('checkAdjustmentSum (_check_sum, :279-294)', () => {
  test('a total and per cost line match passes', () => {
    expect(
      checkAdjustmentSum({
        amountTotal: 15,
        adjustmentLines: [
          { costLineId: 1n, additionalLandedCost: 10 },
          { costLineId: 2n, additionalLandedCost: 5 },
        ],
        costLinePriceUnits: priceUnits,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });

  test('an overall total mismatch fails (:282-283)', () => {
    expect(
      checkAdjustmentSum({
        amountTotal: 16,
        adjustmentLines: [
          { costLineId: 1n, additionalLandedCost: 10 },
          { costLineId: 2n, additionalLandedCost: 5 },
        ],
        costLinePriceUnits: priceUnits,
        currencyRounding: 0.01,
      }),
    ).toBe(false);
  });

  test('a per cost line mismatch fails (:285-293)', () => {
    expect(
      checkAdjustmentSum({
        amountTotal: 15,
        adjustmentLines: [
          { costLineId: 1n, additionalLandedCost: 9 },
          { costLineId: 2n, additionalLandedCost: 6 },
        ],
        costLinePriceUnits: priceUnits,
        currencyRounding: 0.01,
      }),
    ).toBe(false);
  });

  test('the comparison is rounding tolerant', () => {
    expect(
      checkAdjustmentSum({
        amountTotal: 15.001,
        adjustmentLines: [
          { costLineId: 1n, additionalLandedCost: 10.001 },
          { costLineId: 2n, additionalLandedCost: 5 },
        ],
        costLinePriceUnits: priceUnits,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });

  test('a cost line with no adjustment line is not checked', () => {
    expect(
      checkAdjustmentSum({
        amountTotal: 10,
        adjustmentLines: [{ costLineId: 1n, additionalLandedCost: 10 }],
        costLinePriceUnits: priceUnits,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });
});
