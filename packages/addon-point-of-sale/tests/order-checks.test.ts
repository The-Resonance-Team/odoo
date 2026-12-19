// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_order.py
// (_is_pos_order_paid :788-794, action_pos_order_paid :831-855,
// _compute_margin :479-489, _compute_refund_related_fields :427-431,
// _compute_is_invoiced :439-446).
import { describe, expect, test } from 'bun:test';

import {
  checkOrderPaid,
  computeIsInvoiced,
  computeOrderMargin,
  computeRefundRelatedFields,
  isPosOrderPaid,
} from '../index';

describe('isPosOrderPaid and checkOrderPaid (pos_order.py:788-794,831-855)', () => {
  const rounding = {
    rounding: 0.05,
    strategy: 'add_invoice_line' as const,
    roundingMethod: 'HALF-UP' as const,
  };
  const base = {
    cashRounding: true,
    roundingMethod: rounding,
    onlyRoundCashMethod: false,
    payments: [{ amount: 15.7, paymentMethodType: 'cash' }],
    currencyRounding: 0.01,
    amountTotal: 15.72,
    amountPaid: 15.7,
  };

  test('the rounded total is compared with the paid amount', () => {
    expect(isPosOrderPaid(base)).toBe(true);
    expect(isPosOrderPaid({ ...base, cashRounding: false })).toBe(false);
  });

  test('a total refund is checked against the original paid amount', () => {
    expect(
      isPosOrderPaid({
        ...base,
        amountTotal: 10,
        amountPaid: -5,
        refundedOrderAmountTotal: -10,
        refundedOrderAmountPaid: 5,
      }),
    ).toBe(true);
  });

  test('an exact payment is paid', () => {
    expect(checkOrderPaid(base)).toEqual({ kind: 'paid' });
  });

  test('a cash rounding difference within tolerance is accepted', () => {
    // HALF-UP accepts half the rounding: currency.round(0.05 / 2) = 0.03.
    expect(checkOrderPaid({ ...base, amountPaid: 15.7 })).toEqual({ kind: 'paid' });
    const tolerance = checkOrderPaid({ ...base, amountPaid: 15.69, amountTotal: 15.72 });
    expect(tolerance).toEqual({
      kind: 'rounding-tolerance',
      difference: 0.03,
      maxDifference: 0.03,
    });
  });

  test('a difference beyond the tolerance is refused', () => {
    expect(checkOrderPaid({ ...base, amountPaid: 15.6 })).toEqual({
      kind: 'not-paid',
      difference: 0.12,
      maxDifference: 0.03,
    });
  });

  test('without cash rounding any difference is refused', () => {
    expect(checkOrderPaid({ ...base, cashRounding: false, amountPaid: 15.7 })).toEqual({
      kind: 'not-paid',
      difference: 0.02,
    });
  });
});

describe('computeOrderMargin (_compute_margin, pos_order.py:479-489)', () => {
  test('zero until every line cost is computed', () => {
    expect(
      computeOrderMargin({
        lineMargins: [10],
        lineSubtotals: [100],
        isTotalCostComputed: false,
        isRefundOrNegative: false,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: 0, marginPercent: 0 });
  });

  test('the margin over the signed untaxed total', () => {
    expect(
      computeOrderMargin({
        lineMargins: [10, -2],
        lineSubtotals: [100, 50],
        isTotalCostComputed: true,
        isRefundOrNegative: false,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: 8, marginPercent: 8 / 150 });
    expect(
      computeOrderMargin({
        lineMargins: [8],
        lineSubtotals: [150],
        isTotalCostComputed: true,
        isRefundOrNegative: true,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: 8, marginPercent: -8 / 150 });
  });
});

describe('refund and invoicing flags (pos_order.py:427-446)', () => {
  test('distinct refunded orders and the first refunded order', () => {
    expect(
      computeRefundRelatedFields([
        { refundOrderLineOrderIds: [1, 2], refundedOrderLineOrderId: null },
        { refundOrderLineOrderIds: [2], refundedOrderLineOrderId: 9 },
      ]),
    ).toEqual({ refundOrdersCount: 2, refundedOrderId: 9 });
    expect(computeRefundRelatedFields([])).toEqual({ refundOrdersCount: 0, refundedOrderId: null });
  });

  test('a move in the session moves is a global invoice, outside it a single invoice', () => {
    expect(computeIsInvoiced({ accountMoveId: 5, sessionMoveIds: [5] })).toEqual({
      isSinglyInvoiced: false,
      isGloballyInvoiced: true,
      invoiceStatus: 'to_invoice',
    });
    expect(computeIsInvoiced({ accountMoveId: 5, sessionMoveIds: [6] })).toEqual({
      isSinglyInvoiced: true,
      isGloballyInvoiced: false,
      invoiceStatus: 'invoiced',
    });
    expect(computeIsInvoiced({ accountMoveId: null, sessionMoveIds: [] })).toEqual({
      isSinglyInvoiced: false,
      isGloballyInvoiced: false,
      invoiceStatus: 'to_invoice',
    });
  });
});
