import { describe, expect, test } from 'bun:test';

import {
  computePostPutInPackShippingWeight,
  computeWeightIsKg,
  computeWeightUomRounding,
  selectPackageMoveLineIndices,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_package.py
// (pinned 67611077d3ee), lines cited per describe.

describe('computeWeightIsKg (_compute_weight_is_kg, :22-28)', () => {
  test('the weight UoM is compared with the kg UoM', () => {
    expect(computeWeightIsKg(3n, 3n)).toBe(true);
    expect(computeWeightIsKg(3n, 4n)).toBe(false);
    expect(computeWeightIsKg(null, 3n)).toBe(false);
  });
});

describe('computeWeightUomRounding (_compute_weight_is_kg, :22-28)', () => {
  test('the rounding is ten to the minus the decimal precision', () => {
    // :27 10 ** -digits
    expect(computeWeightUomRounding(2)).toBe(0.01);
    expect(computeWeightUomRounding(0)).toBe(1);
    expect(computeWeightUomRounding(5)).toBeCloseTo(0.00001);
  });
});

describe('selectPackageMoveLineIndices (_pre_put_in_pack_hook, :36-46)', () => {
  test('only lines with a carrier are selected', () => {
    expect(
      selectPackageMoveLineIndices({
        lineCarrierIds: [1n, null, 2n],
        linePickingIds: [10n, 10n, 20n],
        contextPickingId: null,
      }),
    ).toEqual([0, 2]);
  });

  test('the lines are narrowed to the picking in context', () => {
    // :41-42 picking_id in context
    expect(
      selectPackageMoveLineIndices({
        lineCarrierIds: [1n, 2n],
        linePickingIds: [10n, 20n],
        contextPickingId: 10n,
      }),
    ).toEqual([0]);
  });
});

describe('computePostPutInPackShippingWeight (_post_put_in_pack_hook, :48-53)', () => {
  test('a truthy weight is kept, a falsy one sets nothing', () => {
    // :51-53 if weight: res.shipping_weight = weight
    expect(computePostPutInPackShippingWeight(3)).toBe(3);
    expect(computePostPutInPackShippingWeight(0)).toBeNull();
    expect(computePostPutInPackShippingWeight(null)).toBeNull();
  });
});
