import { describe, expect, test } from 'bun:test';

import {
  buildPartialReversalLineVals,
  buildStockValuationLineVals,
  computeRoundingDifference,
  computeSessionPickingCounts,
  computeSignedProductQty,
  mergeMoveIds,
  planSessionClosingPickings,
  selectOrdersForClosingCost,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/pos_session.py
// (pinned 67611077d3ee), lines cited per describe.

describe('_compute_picking_count (pos_session.py:16-20)', () => {
  test('counts session pickings and flags any not done', () => {
    expect(computeSessionPickingCounts([])).toEqual({ pickingCount: 0, failedPickings: false });
    expect(computeSessionPickingCounts(['done', 'done'])).toEqual({
      pickingCount: 2,
      failedPickings: false,
    });
    expect(computeSessionPickingCounts(['done', 'assigned'])).toEqual({
      pickingCount: 2,
      failedPickings: true,
    });
  });
});

describe('_create_picking_at_end_of_session (pos_session.py:56-77)', () => {
  const order = (lineIds: number[], partnerCustomerLocationId: number | null = null) => ({
    forceCreatePickingRealTime: false,
    shippingDate: null,
    partnerCustomerLocationId,
    lineIds,
  });

  test('uses the operation type destination, else the first partner location', () => {
    const orders = [order([1])];
    expect(
      planSessionClosingPickings({
        pickingTypeDestinationId: 7,
        fallbackPartnerLocationId: 99,
        orders,
      }),
    ).toEqual([{ locationDestId: 7, lineIds: [1] }]);
    expect(
      planSessionClosingPickings({
        pickingTypeDestinationId: null,
        fallbackPartnerLocationId: 99,
        orders,
      }),
    ).toEqual([{ locationDestId: 99, lineIds: [1] }]);
  });

  test('skips orders forced to real time or shipped, and groups lines by destination', () => {
    const orders = [
      order([1, 2]),
      { ...order([3]), forceCreatePickingRealTime: true },
      { ...order([4]), shippingDate: '2026-12-17' },
      order([2, 5], 42),
      order([6]),
    ];
    expect(
      planSessionClosingPickings({
        pickingTypeDestinationId: 7,
        fallbackPartnerLocationId: 99,
        orders,
      }),
    ).toEqual([
      { locationDestId: 7, lineIds: [1, 2, 6] },
      { locationDestId: 42, lineIds: [2, 5] },
    ]);
  });
});

describe('_get_rounding_difference_vals (pos_session.py:79-92)', () => {
  const base = { cashRounding: true, amount: 0, amountConverted: 0, rounding: 0.01 };

  test('no cash rounding means no line', () => {
    expect(computeRoundingDifference({ ...base, cashRounding: false, amount: -5 })).toBeNull();
  });

  test('a negative amount is a loss booked as a debit', () => {
    expect(computeRoundingDifference({ ...base, amount: -5, amountConverted: -7 })).toEqual({
      kind: 'loss',
      name: 'Rounding line',
      accountKind: 'loss',
      debit: 5,
      credit: 0,
      amountCurrency: 7,
    });
  });

  test('a positive amount is a profit booked as a credit', () => {
    expect(computeRoundingDifference({ ...base, amount: 5, amountConverted: 7 })).toEqual({
      kind: 'profit',
      name: 'Rounding line',
      accountKind: 'profit',
      debit: 0,
      credit: 5,
      amountCurrency: 7,
    });
  });

  test('an amount rounding to zero has no line', () => {
    expect(computeRoundingDifference({ ...base, amount: 0.004, amountConverted: 1 })).toBeNull();
    expect(computeRoundingDifference({ ...base, amount: 0, amountConverted: 1 })).toBeNull();
  });
});

describe('recordset id unions and closing order selection', () => {
  test('_compute_move_ids keeps base order and drops duplicates', () => {
    expect(mergeMoveIds([1, 2], [2, 3, 1, 4])).toEqual([1, 2, 3, 4]);
    expect(mergeMoveIds([], [])).toEqual([]);
  });

  test('close_session_from_ui computes only orders without a total cost', () => {
    const orders = [
      { id: 1, isTotalCostComputed: false },
      { id: 2, isTotalCostComputed: true },
      { id: 3, isTotalCostComputed: false },
    ];
    expect(selectOrdersForClosingCost(orders).map((order) => order.id)).toEqual([1, 3]);
  });
});

describe('_prepare_session_closing_extra_line_commands (pos_session.py:132-183)', () => {
  test('incoming moves get a negative signed quantity', () => {
    expect(computeSignedProductQty(3, true)).toBe(-3);
    expect(computeSignedProductQty(3, false)).toBe(3);
  });

  test('the expense and stock lines mirror quantity and amount', () => {
    const [expense, stock] = buildStockValuationLineVals({
      productDisplayName: 'Chair',
      expenseAccountId: 10,
      stockAccountId: 11,
      partnerId: 8,
      signedProductQty: 2,
      priceUnit: 3,
    });
    expect(expense).toEqual({
      name: 'Chair',
      account_id: 10,
      partner_id: 8,
      quantity: 2,
      amount_currency: 6,
      balance: 6,
    });
    expect(stock).toEqual({
      name: 'Chair',
      account_id: 11,
      partner_id: 8,
      quantity: -2,
      amount_currency: -6,
      balance: -6,
    });
  });
});

describe('_create_partial_reversal_move_from_session_closing (pos_session.py:185-224)', () => {
  test('the expense line reverses the move value and the stock line restores it', () => {
    const [expense, stock] = buildPartialReversalLineVals({
      productName: 'Chair',
      expenseAccountId: 10,
      stockAccountId: 11,
      partnerId: 8,
      currencyId: 1,
      stockMoveValue: 10,
    });
    expect(expense).toEqual({
      name: 'Stock variation for Chair',
      account_id: 10,
      partner_id: 8,
      currency_id: 1,
      amount_currency: 10,
      balance: 10,
    });
    expect(stock).toEqual({
      name: 'Stock variation for Chair',
      account_id: 11,
      partner_id: 8,
      currency_id: 1,
      amount_currency: -10,
      balance: -10,
    });
  });
});
