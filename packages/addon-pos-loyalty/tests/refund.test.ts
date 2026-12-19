import { describe, expect, test } from 'bun:test';

import { getRefundReversalCardIds, getRefundReversalPoints } from '../index';
import type { LoyaltyHistoryRow, OriginOrderLine, RefundLine } from '../index';

// Odoo 20 source: pos_loyalty/models/pos_order.py:298-355 and
// static/src/app/models/loyalty_program.js:34-82. Expected values from
// tests/test_pos_loyalty_points.py (refund tests).

function refundLine(overrides: Partial<RefundLine> = {}): RefundLine {
  return {
    qty: -1,
    priceSubtotalIncl: -50,
    isRewardLine: false,
    isTipLine: false,
    cardId: null,
    refundedCardId: null,
    refundedOrderLine: { orderId: 1n, qty: 2, priceSubtotalIncl: 100 },
    ...overrides,
  };
}

function originLine(overrides: Partial<OriginOrderLine> = {}): OriginOrderLine {
  return {
    orderId: 1n,
    isRewardLine: false,
    isTipLine: false,
    cardId: null,
    priceSubtotalIncl: 100,
    ...overrides,
  };
}

function history(overrides: Partial<LoyaltyHistoryRow> = {}): LoyaltyHistoryRow {
  return { orderId: 1n, programId: 10n, cardId: 1n, issued: 100, used: 0, ...overrides };
}

describe('_get_refund_reversal_points (pos_order.py:298-341)', () => {
  test('half the order reverses half the earned points', () => {
    // test_refund_prorates_earned_points: origin $100 earns 100, refund half.
    const result = getRefundReversalPoints({
      programId: 10n,
      refundLines: [refundLine({ qty: -1 })],
      originOrderLines: [originLine({ priceSubtotalIncl: 100 })],
      history: [history({ issued: 100 })],
    });
    expect(result).toEqual({ issued: -50, used: 0 });
  });

  test('a full refund removes the earned points and returns the spent ones', () => {
    // test_refund_reverses_earned_and_returns_spent: history issued 70, used 150.
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [
          refundLine({
            qty: -1,
            refundedOrderLine: { orderId: 1n, qty: 1, priceSubtotalIncl: 100 },
          }),
        ],
        originOrderLines: [originLine({ priceSubtotalIncl: 100 })],
        history: [history({ issued: 70, used: 150 })],
      }),
    ).toEqual({ issued: -70, used: -150 });
  });

  test('a partial refund prorates both directions', () => {
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [
          refundLine({
            qty: -1,
            refundedOrderLine: { orderId: 1n, qty: 2, priceSubtotalIncl: 100 },
          }),
        ],
        originOrderLines: [originLine({ priceSubtotalIncl: 100 })],
        history: [history({ issued: 70, used: 150 })],
      }),
    ).toEqual({ issued: -35, used: -75 });
  });

  test('no eligible refund line or a zero origin base reverses nothing', () => {
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [],
        originOrderLines: [],
        history: [],
      }),
    ).toEqual({ issued: 0, used: 0 });
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [refundLine({ cardId: 4n })],
        originOrderLines: [originLine()],
        history: [history()],
      }),
    ).toEqual({ issued: 0, used: 0 });
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [refundLine()],
        originOrderLines: [originLine({ priceSubtotalIncl: 0 })],
        history: [history()],
      }),
    ).toEqual({ issued: 0, used: 0 });
  });

  test('the history of another program or origin order is ignored', () => {
    expect(
      getRefundReversalPoints({
        programId: 10n,
        refundLines: [refundLine()],
        originOrderLines: [originLine()],
        history: [history({ programId: 11n }), history({ orderId: 2n })],
      }),
    ).toEqual({ issued: 0, used: 0 });
  });
});

describe('_get_refund_reversal_cards (pos_order.py:343-355)', () => {
  test('the cards the origin orders credited for the program, deduplicated', () => {
    expect(
      getRefundReversalCardIds({
        originOrderIds: [1n, 2n],
        programId: 10n,
        history: [
          history({ cardId: 5n }),
          history({ cardId: 6n }),
          history({ cardId: 5n, orderId: 2n }),
          history({ cardId: 7n, programId: 11n }),
          history({ cardId: 8n, orderId: 3n }),
        ],
      }),
    ).toEqual([5n, 6n]);
    expect(getRefundReversalCardIds({ originOrderIds: [], programId: 10n, history: [] })).toEqual(
      [],
    );
  });
});
