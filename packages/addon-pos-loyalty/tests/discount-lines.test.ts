import { describe, expect, test } from 'bun:test';

import { getDiscountLineIds } from '../index';

// Odoo 20 source: addons/pos_loyalty/models/account_move_line.py:9-22.

describe('_get_discount_lines (account_move_line.py:9-22)', () => {
  const lines = [
    { id: 1n, moveId: 10n, productId: 100n },
    { id: 2n, moveId: 10n, productId: 101n },
    { id: 3n, moveId: 10n, productId: 200n },
    { id: 4n, moveId: 20n, productId: 100n },
    { id: 5n, moveId: 30n, productId: 100n },
  ];
  const posLines = [
    { orderId: 7n, productId: 101n, isRewardLine: true, rewardType: 'discount' },
    { orderId: 7n, productId: 200n, isRewardLine: false, rewardType: 'discount' },
    { orderId: 8n, productId: 300n, isRewardLine: true, rewardType: 'discount' },
    { orderId: 7n, productId: 400n, isRewardLine: true, rewardType: 'product' },
  ];

  test('keeps the base lines and adds discount reward products of POS orders on the move', () => {
    expect(
      getDiscountLineIds({
        baseLineIds: [1n],
        lines,
        posOrderIdsByMove: new Map([
          [10n, [7n]],
          [20n, []],
        ]),
        posLines,
      }),
    ).toEqual([1n, 2n]);
  });

  test('a line without POS orders or without reward product is not a discount line', () => {
    expect(
      getDiscountLineIds({
        baseLineIds: [],
        lines: [{ id: 5n, moveId: 30n, productId: 100n }],
        posOrderIdsByMove: new Map(),
        posLines,
      }),
    ).toEqual([]);
    expect(
      getDiscountLineIds({
        baseLineIds: [],
        lines: [{ id: 3n, moveId: 10n, productId: 200n }],
        posOrderIdsByMove: new Map([[10n, [7n]]]),
        posLines,
      }),
    ).toEqual([]);
  });
});
