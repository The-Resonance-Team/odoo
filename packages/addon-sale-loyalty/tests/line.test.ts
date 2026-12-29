// Odoo 20 source: sale_loyalty/models/sale_order_line.py:19-178 and
// sale_loyalty/static/src/sale_order_form_view/sale_order_static_list.js.
import { describe, expect, test } from 'bun:test';

import {
  canBeEditedOnPortal,
  canBeInvoicedAlone,
  computeBaseLineSpecialType,
  computeCreateHistoryPairs,
  computeIsRewardLine,
  computeLoyaltyResetValues,
  computePointsCostWritePairs,
  computeRewardDisplayPrice,
  computeRewardLineKeys,
  isDiscountLine,
  isSellableLine,
  selectRelatedRewardLineIds,
  shouldPropagateQuantity,
  splitRewardLines,
} from '../index';

describe('reward line split (_compute_name/_compute_discount/_compute_tax_ids, sale_order_line.py:19-50)', () => {
  test('a line is a reward line when it has a reward', () => {
    expect(computeIsRewardLine(5n)).toBe(true);
    expect(computeIsRewardLine(null)).toBe(false);
  });

  test('splits reward lines from the lines the super computation runs on', () => {
    expect(splitRewardLines([{ rewardId: 1n }, { rewardId: null }])).toEqual({
      rewardLines: [{ rewardId: 1n }],
      regularLines: [{ rewardId: null }],
    });
  });
});

describe('line values', () => {
  test('a discount reward line has the loyalty_discount special type', () => {
    // _prepare_base_line_for_taxes_computation (sale_order_line.py:52-57).
    expect(computeBaseLineSpecialType('discount')).toBe('loyalty_discount');
    expect(computeBaseLineSpecialType('product')).toBeUndefined();
    expect(computeBaseLineSpecialType(null)).toBeUndefined();
  });

  test('a non-product reward keeps its price unit', () => {
    // _get_display_price (sale_order_line.py:59-65).
    const reward = { isRewardLine: true, priceUnit: 8, regularDisplayPrice: 2 };
    expect(computeRewardDisplayPrice({ ...reward, rewardType: 'discount' })).toBe(8);
    expect(computeRewardDisplayPrice({ ...reward, rewardType: 'product' })).toBe(2);
    expect(computeRewardDisplayPrice({ ...reward, isRewardLine: false, rewardType: null })).toBe(2);
  });

  test('the reset values, complete or not', () => {
    // _reset_loyalty (sale_order_line.py:73-85).
    expect(computeLoyaltyResetValues(false)).toEqual({
      pointsCost: 0,
      priceUnit: 0,
      technicalPriceUnit: 0,
    });
    expect(computeLoyaltyResetValues(true)).toEqual({
      pointsCost: 0,
      priceUnit: 0,
      technicalPriceUnit: 0,
      couponId: null,
      rewardId: null,
    });
  });
});

describe('line predicates', () => {
  test('a reward line is never invoiced alone', () => {
    // _can_be_invoiced_alone (sale_order_line.py:67-68).
    expect(canBeInvoicedAlone({ baseResult: true, isRewardLine: false })).toBe(true);
    expect(canBeInvoicedAlone({ baseResult: true, isRewardLine: true })).toBe(false);
  });

  test('a discount reward line is a discount line', () => {
    // _is_discount_line (sale_order_line.py:70-71).
    expect(isDiscountLine({ baseResult: true, rewardType: null })).toBe(true);
    expect(isDiscountLine({ baseResult: false, rewardType: 'discount' })).toBe(true);
    expect(isDiscountLine({ baseResult: false, rewardType: 'product' })).toBe(false);
  });

  test('reward lines are not sellable', () => {
    // _sellable_lines_domain (sale_order_line.py:172-173).
    expect(isSellableLine(null)).toBe(true);
    expect(isSellableLine(3n)).toBe(false);
  });

  test('a reward line is not editable on the portal', () => {
    // _can_be_edited_on_portal (sale_order_line.py:177-178).
    expect(canBeEditedOnPortal({ baseResult: true, isRewardLine: false })).toBe(true);
    expect(canBeEditedOnPortal({ baseResult: true, isRewardLine: true })).toBe(false);
  });

  test('a reward line does not propagate its quantity', () => {
    // sale_order_static_list.js.
    expect(shouldPropagateQuantity({ baseResult: true, isRewardLine: false })).toBe(true);
    expect(shouldPropagateQuantity({ baseResult: true, isRewardLine: true })).toBe(false);
  });
});

describe('reward line keys and related lines (sale_order_line.py:120-170)', () => {
  const lines = [
    { id: 1n, rewardId: 5n, couponId: 2n, rewardIdentifierCode: 'a' },
    { id: 2n, rewardId: 5n, couponId: 2n, rewardIdentifierCode: 'a' },
    { id: 3n, rewardId: 5n, couponId: 2n, rewardIdentifierCode: 'b' },
    { id: 4n, rewardId: null, couponId: null, rewardIdentifierCode: null },
  ];

  test('the unique keys of the reward lines', () => {
    expect(computeRewardLineKeys(lines)).toEqual([
      { rewardId: 5n, couponId: 2n, rewardIdentifierCode: 'a' },
      { rewardId: 5n, couponId: 2n, rewardIdentifierCode: 'b' },
    ]);
  });

  test('the order lines sharing a key', () => {
    const keys = computeRewardLineKeys([lines[0]]);
    expect(selectRelatedRewardLineIds(lines, keys)).toEqual([1n, 2n]);
  });
});

describe('history recomputation (sale_order_line.py:88-118)', () => {
  test('create pairs need a coupon, a cost and a confirmed line', () => {
    expect(
      computeCreateHistoryPairs([
        { orderId: 1n, couponId: 2n, pointsCost: 1, state: 'sale' },
        { orderId: 1n, couponId: 2n, pointsCost: 2, state: 'sale' },
        { orderId: 1n, couponId: 2n, pointsCost: 1, state: 'draft' },
        { orderId: 1n, couponId: null, pointsCost: 1, state: 'sale' },
        { orderId: 1n, couponId: 2n, pointsCost: 0, state: 'sale' },
      ]),
    ).toEqual([[1n, 2n]]);
  });

  test('a points cost write rebuilds the previous and the new coupon', () => {
    const previous = new Map([[1n, { pointsCost: 3, couponId: 2n }]]);
    expect(
      computePointsCostWritePairs({
        previous,
        lines: [{ id: 1n, orderId: 5n, couponId: 2n, pointsCost: 4, state: 'sale' }],
      }),
    ).toEqual([[5n, 2n]]);
    expect(
      computePointsCostWritePairs({
        previous,
        lines: [{ id: 1n, orderId: 5n, couponId: 3n, pointsCost: 4, state: 'sale' }],
      }),
    ).toEqual([
      [5n, 2n],
      [5n, 3n],
    ]);
    expect(
      computePointsCostWritePairs({
        previous,
        lines: [{ id: 1n, orderId: 5n, couponId: 2n, pointsCost: 4, state: 'draft' }],
      }),
    ).toEqual([]);
    expect(
      computePointsCostWritePairs({
        previous,
        lines: [{ id: 1n, orderId: 5n, couponId: 2n, pointsCost: 3, state: 'sale' }],
      }),
    ).toEqual([]);
  });
});
