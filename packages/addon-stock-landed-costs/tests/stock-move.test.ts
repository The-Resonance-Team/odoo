import { describe, expect, test } from 'bun:test';

import {
  computeStdPriceValueWithLandedCosts,
  computeValueFromExtra,
  groupLandedCostsByMove,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_move.py
// (pinned 67611077d3ee), lines cited per describe.

describe('groupLandedCostsByMove (_get_landed_cost, :7-10)', () => {
  test('only done landed costs are grouped, by move', () => {
    const grouped = groupLandedCostsByMove([
      { moveId: 1n, costId: 10n, costState: 'done', additionalLandedCost: 5 },
      { moveId: 2n, costId: 11n, costState: 'draft', additionalLandedCost: 7 },
      { moveId: 1n, costId: 12n, costState: 'done', additionalLandedCost: 3 },
    ]);
    expect([...grouped.keys()]).toEqual([1n]);
    expect(grouped.get(1n)?.map((line) => line.additionalLandedCost)).toEqual([5, 3]);
    expect(grouped.get(2n)).toBeUndefined();
  });
});

describe('computeStdPriceValueWithLandedCosts (_get_value_from_std_price, :12-27)', () => {
  const base = {
    value: 100,
    valuedQty: 10,
    quantity: 5,
    stdPrice: false,
    costMethod: 'fifo',
    validatingCostId: 1n,
    landedCosts: [
      { costId: 1n, additionalLandedCost: 30 },
      { costId: 2n, additionalLandedCost: 20 },
    ],
  };

  test('the already applied landed costs of other costs are removed, then prorated', () => {
    // (100 - 20) / 10 * 5
    expect(computeStdPriceValueWithLandedCosts(base)).toBe(40);
  });

  test('the cost being validated does not remove its own value', () => {
    expect(
      computeStdPriceValueWithLandedCosts({
        ...base,
        landedCosts: [{ costId: 1n, additionalLandedCost: 30 }],
      }),
    ).toBe(50);
  });

  test('outside a validation the super value is kept', () => {
    expect(computeStdPriceValueWithLandedCosts({ ...base, validatingCostId: null })).toBeNull();
  });

  test('a forced standard price is kept', () => {
    expect(computeStdPriceValueWithLandedCosts({ ...base, stdPrice: true })).toBeNull();
  });

  test('other cost methods are kept', () => {
    expect(computeStdPriceValueWithLandedCosts({ ...base, costMethod: 'standard' })).toBeNull();
  });

  test('a zero valued quantity is kept', () => {
    expect(computeStdPriceValueWithLandedCosts({ ...base, valuedQty: 0 })).toBeNull();
  });
});

describe('computeValueFromExtra (_get_value_from_extra, :28-54)', () => {
  const templates = {
    withVendorBill: (values: { value: string; vendorBill: string; landedCost: string }) =>
      `+ ${values.value} from ${values.vendorBill} (Landed Cost: ${values.landedCost})`,
    withoutVendorBill: (values: { value: string; landedCost: string }) =>
      `+ ${values.value} (Landed Cost: ${values.landedCost})`,
    header: (landedCosts: string) => `Additional landed costs:\n${landedCosts}`,
  };
  const formatValue = (value: number): string => value.toFixed(2);

  test('landed costs add to the value and to the description', () => {
    expect(
      computeValueFromExtra({
        value: 30,
        description: 'base',
        landedCosts: [
          {
            costId: 1n,
            additionalLandedCost: 10,
            vendorBillDisplayName: 'BILL/1',
            landedCostDisplayName: 'LC1',
          },
          {
            costId: 2n,
            additionalLandedCost: 5,
            vendorBillDisplayName: null,
            landedCostDisplayName: 'LC2',
          },
        ],
        formatValue,
        templates,
      }),
    ).toEqual({
      value: 45,
      description:
        'base\nAdditional landed costs:\n+ 10.00 from BILL/1 (Landed Cost: LC1)\n+ 5.00 (Landed Cost: LC2)',
    });
  });

  test('an empty description starts with the landed cost block', () => {
    expect(
      computeValueFromExtra({
        value: 0,
        description: '',
        landedCosts: [
          {
            costId: 1n,
            additionalLandedCost: 2,
            vendorBillDisplayName: null,
            landedCostDisplayName: 'LC1',
          },
        ],
        formatValue,
        templates,
      }),
    ).toEqual({
      value: 2,
      description: 'Additional landed costs:\n+ 2.00 (Landed Cost: LC1)',
    });
  });

  test('without landed costs nothing changes', () => {
    expect(
      computeValueFromExtra({
        value: 30,
        description: 'base',
        landedCosts: [],
        formatValue,
        templates,
      }),
    ).toEqual({ value: 30, description: 'base' });
  });
});
