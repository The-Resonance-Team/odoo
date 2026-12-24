import { describe, expect, test } from 'bun:test';

import type { ValuationCostLine, ValuationMoveValue } from '../index';
import { buildValuationMoveValues, computeValuationLines } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// get_valuation_lines at lines 164-239. Odoo cases:
// addons/stock_landed_costs/tests/test_stock_landed_costs_purchase.py
// (test_00_landed_costs_on_incoming_shipment,
// test_01_negative_landed_costs_on_incoming_shipment),
// test_stock_landed_costs.py (test_landed_cost_for_specific_products) and
// test_stock_landed_costs_rounding.py
// (test_lc_cost_split_cumulative_rounding_diff).

const ROUNDING = 0.01;

function equalSplit(priceUnit: number, id = 1n): ValuationCostLine {
  return { id, priceUnit, splitMethod: 'equal', applyOnProductIds: [] };
}

function move(overrides: Partial<ValuationMoveValue>): ValuationMoveValue {
  return {
    productId: 1n,
    moveId: 1n,
    quantity: 1,
    formerCost: 0,
    weight: 0,
    volume: 0,
    ...overrides,
  };
}

describe('buildValuationMoveValues (:170-182)', () => {
  test('cancelled moves and moves without quantity are skipped; weight and volume scale', () => {
    expect(
      buildValuationMoveValues([
        {
          moveId: 1n,
          productId: 10n,
          state: 'done',
          moveQuantity: 2,
          quantity: 6,
          formerCost: 12,
          productWeight: 1.5,
          productVolume: 0.5,
        },
        {
          moveId: 2n,
          productId: 11n,
          state: 'cancel',
          moveQuantity: 1,
          quantity: 1,
          formerCost: 5,
          productWeight: 1,
          productVolume: 1,
        },
        {
          moveId: 3n,
          productId: 12n,
          state: 'done',
          moveQuantity: 0,
          quantity: 0,
          formerCost: 5,
          productWeight: 1,
          productVolume: 1,
        },
      ]),
    ).toEqual([{ productId: 10n, moveId: 1n, quantity: 6, formerCost: 12, weight: 9, volume: 3 }]);
  });
});

describe('computeValuationLines (:164-239)', () => {
  const twoMoves = [
    move({ productId: 1n, moveId: 1n, quantity: 5 }),
    move({ productId: 2n, moveId: 2n, quantity: 10 }),
  ];

  test('no move values gives no lines (:184-185)', () => {
    expect(
      computeValuationLines({
        costId: 1n,
        costLines: [equalSplit(10)],
        moveValues: [],
        currencyRounding: ROUNDING,
      }),
    ).toEqual([]);
  });

  test('equal split of 10 over two moves is 5 each (test_00)', () => {
    const lines = computeValuationLines({
      costId: 7n,
      costLines: [equalSplit(10)],
      moveValues: twoMoves,
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([5, 5]);
    expect(lines.map((line) => line.costId)).toEqual([7n, 7n]);
    expect(lines.map((line) => line.costLineId)).toEqual([1n, 1n]);
  });

  test('by quantity: 150 over 5 and 10 units (test_00)', () => {
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(150), splitMethod: 'by_quantity' }],
      moveValues: twoMoves,
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([50, 100]);
  });

  test('by weight: 250 over weight 50 and 200 (test_00)', () => {
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(250), splitMethod: 'by_weight' }],
      moveValues: [
        move({ productId: 1n, quantity: 5, weight: 50 }),
        move({ productId: 2n, quantity: 10, weight: 200 }),
      ],
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([50, 200]);
  });

  test('by volume: 20 over volume 5 and 15 (test_00)', () => {
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(20), splitMethod: 'by_volume' }],
      moveValues: [
        move({ productId: 1n, quantity: 5, volume: 5 }),
        move({ productId: 2n, quantity: 10, volume: 15 }),
      ],
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([5, 15]);
  });

  test('by current cost: 40 over former costs 100 and 300', () => {
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(40), splitMethod: 'by_current_cost_price' }],
      moveValues: [
        move({ productId: 1n, formerCost: 100 }),
        move({ productId: 2n, formerCost: 300 }),
      ],
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([10, 30]);
  });

  test('by current cost divides by the rounded former cost total (:193, :226-227)', () => {
    // Both former costs round to 0.01, so the denominator is 0.02 and each
    // unrounded share is 0.005 * (40 / 0.02) = 10; the residual then lands on
    // the last line. With the raw total 0.01 each share would be 20.
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(40), splitMethod: 'by_current_cost_price' }],
      moveValues: [
        move({ productId: 1n, formerCost: 0.005 }),
        move({ productId: 2n, formerCost: 0.005 }),
      ],
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([10, 30]);
  });

  test('a zero split total falls through to the equal split (:228-229)', () => {
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(10), splitMethod: 'by_quantity' }],
      moveValues: [move({ productId: 1n, quantity: 0 }), move({ productId: 2n, quantity: 0 })],
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([5, 5]);
  });

  test('apply on products filters the moves and the totals (test_landed_cost_for_specific_products)', () => {
    const moveValues = [
      move({ productId: 1n, moveId: 1n, quantity: 3 }), // refrigerator
      move({ productId: 2n, moveId: 2n, quantity: 1 }), // oven
      move({ productId: 3n, moveId: 3n, quantity: 5 }), // other
    ];
    const onlyRefrigerator = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(100), splitMethod: 'by_quantity', applyOnProductIds: [1n] }],
      moveValues,
      currencyRounding: ROUNDING,
    });
    expect(onlyRefrigerator.map((line) => [line.productId, line.additionalLandedCost])).toEqual([
      [1n, 100],
    ]);

    const refrigeratorAndOven = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(100), splitMethod: 'by_quantity', applyOnProductIds: [1n, 2n] }],
      moveValues,
      currencyRounding: ROUNDING,
    });
    expect(refrigeratorAndOven.map((line) => [line.productId, line.additionalLandedCost])).toEqual([
      [1n, 75],
      [2n, 25],
    ]);
  });

  test('a cost line with no matching move is skipped (:198-199)', () => {
    expect(
      computeValuationLines({
        costId: 1n,
        costLines: [{ ...equalSplit(10), applyOnProductIds: [99n] }],
        moveValues: [move({ productId: 1n })],
        currencyRounding: ROUNDING,
      }),
    ).toEqual([]);
  });

  test('the rounding difference goes to the last line (test_lc_cost_split_cumulative_rounding_diff)', () => {
    const moveValues = Array.from({ length: 6 }, (_, index) =>
      move({ productId: BigInt(index + 1), moveId: BigInt(index + 1) }),
    );
    const lines = computeValuationLines({
      costId: 1n,
      costLines: [equalSplit(6.85)],
      moveValues,
      currencyRounding: ROUNDING,
    });
    expect(lines.map((line) => line.additionalLandedCost)).toEqual([
      1.14, 1.14, 1.14, 1.14, 1.14, 1.15,
    ]);
  });

  test('a negative cost reverses the shares (test_01_negative_landed_costs)', () => {
    const equal = computeValuationLines({
      costId: 1n,
      costLines: [equalSplit(-5)],
      moveValues: twoMoves,
      currencyRounding: ROUNDING,
    });
    expect(equal.map((line) => line.additionalLandedCost)).toEqual([-2.5, -2.5]);

    const byQuantity = computeValuationLines({
      costId: 1n,
      costLines: [{ ...equalSplit(-50), splitMethod: 'by_quantity' }],
      moveValues: twoMoves,
      currencyRounding: ROUNDING,
    });
    expect(byQuantity.map((line) => line.additionalLandedCost)).toEqual([-16.67, -33.33]);
  });
});
