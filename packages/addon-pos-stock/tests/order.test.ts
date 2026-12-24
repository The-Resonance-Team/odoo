import { describe, expect, test } from 'bun:test';

import {
  computePickingCounts,
  computePosAngloSaxonPriceUnit,
  forceCreatePickingRealTime,
  isProductStorableFifoAvco,
  planOrderPicking,
  planShippingDateUpdate,
  selectLinesForClosingCost,
  selectLinesForRealTimeCost,
  shouldCreateMissingInvoicePicking,
  shouldCreatePickingRealTime,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/pos_order.py and
// pos_order_line.py (pinned 67611077d3ee), lines cited per describe.

describe('pos.order picking counts (_compute_picking_count, pos_order.py:14-18)', () => {
  test('counts every picking and flags any not done', () => {
    expect(computePickingCounts([])).toEqual({ pickingCount: 0, failedPickings: false });
    expect(computePickingCounts(['done', 'done'])).toEqual({
      pickingCount: 2,
      failedPickings: false,
    });
    expect(computePickingCounts(['done', 'ready'])).toEqual({
      pickingCount: 2,
      failedPickings: true,
    });
  });
});

describe('real-time picking decisions (pos_order.py:102-106)', () => {
  test('_should_create_picking_real_time', () => {
    expect(shouldCreatePickingRealTime(false, false)).toBe(true);
    expect(shouldCreatePickingRealTime(true, false)).toBe(false);
    expect(shouldCreatePickingRealTime(true, true)).toBe(true);
  });

  test('_force_create_picking_real_time covers anglo-saxon invoiced orders and refunded shipping', () => {
    expect(
      forceCreatePickingRealTime({
        angloSaxonAccounting: true,
        toInvoice: true,
        refundedShippingDate: null,
      }),
    ).toBe(true);
    expect(
      forceCreatePickingRealTime({
        angloSaxonAccounting: true,
        toInvoice: false,
        refundedShippingDate: null,
      }),
    ).toBe(false);
    expect(
      forceCreatePickingRealTime({
        angloSaxonAccounting: false,
        toInvoice: true,
        refundedShippingDate: null,
      }),
    ).toBe(false);
    expect(
      forceCreatePickingRealTime({
        angloSaxonAccounting: false,
        toInvoice: false,
        refundedShippingDate: '2026-12-17',
      }),
    ).toBe(true);
  });
});

describe('_create_order_picking (pos_order.py:25-50)', () => {
  const base = {
    hasPicking: false,
    shippingDate: false,
    isRefund: false,
    hasRefundedOrder: false,
    shouldCreatePickingRealTime: true,
  };

  test('an existing picking ends the plan', () => {
    expect(planOrderPicking({ ...base, hasPicking: true })).toBe('none');
  });

  test('a shipping date launches the stock rule unless a shipped order is refunded', () => {
    expect(planOrderPicking({ ...base, shippingDate: true })).toBe('launch-stock-rule');
    expect(planOrderPicking({ ...base, shippingDate: true, isRefund: true })).toBe(
      'launch-stock-rule',
    );
    expect(
      planOrderPicking({ ...base, shippingDate: true, isRefund: true, hasRefundedOrder: true }),
    ).toBe('pickings-from-lines');
  });

  test('without a shipping date only real-time stock creates pickings', () => {
    expect(planOrderPicking(base)).toBe('pickings-real-time');
    expect(planOrderPicking({ ...base, shouldCreatePickingRealTime: false })).toBe('none');
  });
});

describe('process_saved_payments shipping date (pos_order.py:64-69)', () => {
  test('a saved shipping date reschedules only pickings not done or cancelled', () => {
    expect(
      planShippingDateUpdate({
        shippingDate: '2026-12-17',
        pickings: [
          { id: 1, state: 'assigned' },
          { id: 2, state: 'done' },
          { id: 3, state: 'cancel' },
        ],
      }),
    ).toEqual({ orderShippingDate: '2026-12-17', pickingIds: [1] });
  });

  test('no shipping date means no write', () => {
    expect(
      planShippingDateUpdate({ shippingDate: null, pickings: [{ id: 1, state: 'assigned' }] }),
    ).toBeNull();
  });
});

describe('_prepare_missing_invoice_moves (pos_order.py:95-100)', () => {
  test('creates a picking only when none existed, real time now applies and the session is open', () => {
    const input = {
      isPickingCreated: false,
      shouldCreatePickingRealTime: true,
      sessionState: 'opened',
    };
    expect(shouldCreateMissingInvoicePicking(input)).toBe(true);
    expect(shouldCreateMissingInvoicePicking({ ...input, isPickingCreated: true })).toBe(false);
    expect(
      shouldCreateMissingInvoicePicking({ ...input, shouldCreatePickingRealTime: false }),
    ).toBe(false);
    expect(shouldCreateMissingInvoicePicking({ ...input, sessionState: 'closed' })).toBe(false);
  });
});

describe('_get_pos_anglo_saxon_price_unit (pos_order.py:52-62)', () => {
  const base = {
    hasMoves: false,
    movePriceUnit: 0,
    costMethod: 'fifo',
    standardPrice: 4,
    fifoValue: 10,
    quantity: 2,
  };

  test('valued moves give their price unit', () => {
    expect(computePosAngloSaxonPriceUnit({ ...base, hasMoves: true, movePriceUnit: 3.5 })).toBe(
      3.5,
    );
  });

  test('standard and average fall back to the standard price', () => {
    expect(computePosAngloSaxonPriceUnit({ ...base, costMethod: 'standard' })).toBe(4);
    expect(computePosAngloSaxonPriceUnit({ ...base, costMethod: 'average' })).toBe(4);
  });

  test('fifo divides the fifo value by the quantity', () => {
    expect(computePosAngloSaxonPriceUnit(base)).toBe(5);
    expect(computePosAngloSaxonPriceUnit({ ...base, quantity: 0 })).toBe(0);
  });
});

describe('cost selection (pos_order_line.py:148-183)', () => {
  const lines = [
    { id: 1, isStorable: true, costMethod: 'fifo' },
    { id: 2, isStorable: false, costMethod: 'fifo' },
    { id: 3, isStorable: true, costMethod: 'standard' },
    { id: 4, isStorable: true, costMethod: 'average' },
  ];

  test('_is_product_storable_fifo_avco', () => {
    expect(isProductStorableFifoAvco({ isStorable: true, costMethod: 'fifo' })).toBe(true);
    expect(isProductStorableFifoAvco({ isStorable: true, costMethod: 'average' })).toBe(true);
    expect(isProductStorableFifoAvco({ isStorable: false, costMethod: 'fifo' })).toBe(false);
    expect(isProductStorableFifoAvco({ isStorable: true, costMethod: 'standard' })).toBe(false);
  });

  test('_get_total_cost_in_real_time_lines filters only when pickings are deferred', () => {
    expect(selectLinesForRealTimeCost(lines, true).map((line) => line.id)).toEqual([1, 2, 3, 4]);
    expect(selectLinesForRealTimeCost(lines, false).map((line) => line.id)).toEqual([2, 3]);
  });

  test('_compute_total_cost_at_session_closing keeps storable fifo/avco lines', () => {
    expect(selectLinesForClosingCost(lines).map((line) => line.id)).toEqual([1, 4]);
  });
});
