// Odoo 20 source: odoo-old/addons/point_of_sale/models/
//   pos_order.py:562-573,691-710,1031-1053,1076-1104,238-275,1502-1575
//   pos_order_line.py:102-119
//   pos_config.py:236-239
//   pos_payment.py:81-104
import { describe, expect, test } from 'bun:test';

import {
  aggregateMoveLinePayments,
  checkPaymentMethodAllowed,
  computeAmountPaid,
  computeOrderName,
  computePaymentDisplayName,
  getNextOrderRef,
  getOrderNameFromPosReference,
  getReferenceLastPart,
  getRefundedOrderIds,
  isPaymentEditable,
  planChangePayment,
  planRefundLines,
  prepareRefundData,
  prepareRefundValues,
  updateSequenceNumber,
} from '../index';

describe('order naming (pos_order.py:562-573,691-710; pos_config.py:236-239)', () => {
  test('the next order reference is yy + device - config - number', () => {
    expect(
      getNextOrderRef({ nextNumber: '000123', configId: 3, deviceIdentifier: '7', year: 2026 }),
    ).toBe('267-3-000123');
    expect(getNextOrderRef({ nextNumber: '000001', configId: 1, year: 2026 })).toBe('260-1-000001');
  });

  test('the sequence prefix and suffix are stripped from the next number', () => {
    expect(updateSequenceNumber({ next: 'POS/000123-S', prefix: 'POS/', suffix: '-S' })).toBe(
      '000123',
    );
    expect(updateSequenceNumber({ next: 'POS/000123', prefix: 'POS/' })).toBe('000123');
    expect(updateSequenceNumber({ next: '000123-S', suffix: '-S' })).toBe('000123');
    expect(updateSequenceNumber({ next: '000123' })).toBe('000123');
  });

  test('the last reference part is after the last dash', () => {
    expect(getReferenceLastPart('250-3-000123')).toBe('000123');
    expect(getReferenceLastPart('000123')).toBe('000123');
  });

  test('the order name is the sequence prefix (or config name) and the reference part', () => {
    expect(
      getOrderNameFromPosReference({
        posReference: '250-3-000123',
        sequencePrefix: 'POS',
        sequenceSuffix: 'X',
        configName: 'Shop',
      }),
    ).toBe('POS - 000123 - X');
    expect(getOrderNameFromPosReference({ posReference: '250-3-000123', configName: 'Shop' })).toBe(
      'Shop - 000123',
    );
  });

  test('a refund order is named after the order it refunds', () => {
    const base = { posReference: '250-3-000123', configName: 'Shop' };
    expect(computeOrderName({ ...base, refundedOrderName: 'Shop - 000100' })).toBe(
      'Shop - 000100 REFUND',
    );
    expect(computeOrderName({ ...base, refundedOrderName: null })).toBe('Shop - 000123');
  });
});

describe('refund preparation (pos_order_line.py:102-119; pos_order.py:1031-1104)', () => {
  test('the refund line values', () => {
    expect(prepareRefundData({ id: 5, name: 'Line', qty: 3, refundedQty: 1 }, 9)).toEqual({
      name: 'Line REFUND',
      qty: -2,
      orderId: 9,
      isTotalCostComputed: false,
      refundedOrderlineId: 5,
    });
  });

  test('the refund order values', () => {
    expect(
      prepareRefundValues({ orderName: 'ORD', sessionId: 2, posReference: '250-1-1' }),
    ).toEqual({
      name: 'ORD REFUND',
      sessionId: 2,
      posReference: '250-1-1',
      lines: false,
      amountPaid: 0,
      isTotalCostComputed: false,
      isRefund: true,
    });
  });

  test('only create and update commands with a refunded line give their order', () => {
    expect(
      getRefundedOrderIds([
        { command: 0, refundedOrderlineId: 10, orderId: 100 },
        { command: 1, refundedOrderlineId: 11, orderId: 100 },
        { command: 2, refundedOrderlineId: 12, orderId: 101 },
        { command: 0, refundedOrderlineId: null, orderId: 102 },
        { command: 4, refundedOrderlineId: 13, orderId: 103 },
      ]),
    ).toEqual([100]);
  });

  test('the refund line plan re-links combo parents to their refund copy', () => {
    const plan = planRefundLines(
      [
        { id: 1, qty: 2, refundedQty: 0, comboParentId: null },
        { id: 2, qty: 1, refundedQty: 1, comboParentId: 1 },
        { id: 3, qty: 2, refundedQty: 0, comboParentId: 1 },
        { id: 4, qty: 1, refundedQty: 0, comboParentId: 2 },
      ],
      new Map([
        [1, 11],
        [2, 12],
        [3, 13],
      ]),
    );
    expect(plan.skippedLineIds).toEqual([2, 4]);
    expect(plan.links).toEqual([
      { lineId: 1, refundLineId: 11, refundComboParentId: null },
      { lineId: 3, refundLineId: 13, refundComboParentId: 11 },
    ]);
  });
});

describe('payment checks (pos_payment.py:81-104; pos_order.py:238-275)', () => {
  test('only done or status-less payments are counted as paid', () => {
    expect(
      computeAmountPaid([
        { amount: 5 },
        { amount: 3, paymentStatus: 'done' },
        { amount: 2, paymentStatus: 'pending' },
      ]),
    ).toBe(8);
  });

  test('the display name is the label and the formatted amount', () => {
    const formatAmount = (amount: number) => `$${amount.toFixed(2)}`;
    expect(computePaymentDisplayName({ name: 'Cash', amount: 10, formatAmount })).toBe(
      'Cash $10.00',
    );
    expect(computePaymentDisplayName({ amount: 10, formatAmount })).toBe('$10.00');
  });

  test('a payment of a posted or invoiced order cannot change', () => {
    expect(isPaymentEditable({ orderState: 'done', hasAccountMove: false })).toBe(false);
    expect(isPaymentEditable({ orderState: 'draft', hasAccountMove: true })).toBe(false);
    expect(isPaymentEditable({ orderState: 'draft', hasAccountMove: false })).toBe(true);
  });

  test('the method must be allowed by the config and pay later needs a customer', () => {
    const base = {
      paymentMethodId: 1,
      configPaymentMethodIds: [1],
      paymentMethodType: 'cash',
      partnerId: null,
    };
    expect(checkPaymentMethodAllowed(base)).toEqual({ ok: true });
    expect(checkPaymentMethodAllowed({ ...base, paymentMethodId: 2 })).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    expect(checkPaymentMethodAllowed({ ...base, paymentMethodType: 'pay_later' })).toEqual({
      ok: false,
      reason: 'customer-required',
    });
  });

  test('the change payment plan', () => {
    const base = {
      draft: false,
      amountReturn: 5,
      currencyRounding: 0.01,
      cashPaymentMethodId: 7,
    };
    expect(planChangePayment({ ...base, draft: true })).toEqual({ kind: 'none' });
    expect(planChangePayment({ ...base, amountReturn: 0 })).toEqual({ kind: 'none' });
    expect(planChangePayment({ ...base, cashPaymentMethodId: null })).toEqual({
      kind: 'missing-cash-payment-method',
    });
    expect(planChangePayment(base)).toEqual({
      kind: 'create',
      values: { name: 'return', amount: 5, paymentMethodId: 7, isChange: true },
    });
    expect(planChangePayment({ ...base, firstPaymentForeignCurrency: { id: 2, rate: 2 } })).toEqual(
      {
        kind: 'create',
        values: {
          name: 'return',
          amount: 5,
          paymentMethodId: 7,
          isChange: true,
          amountCurrency: 10,
          foreignCurrencyId: 2,
        },
      },
    );
  });
});

describe('move-line payment aggregation (pos_order.py:1502-1575)', () => {
  const payment = {
    paymentMethodId: 1,
    paymentMethodName: 'Cash',
    paymentMethodType: 'cash',
    orderPartnerId: 5,
    orderPartnerName: 'Alice',
    currencyId: 1,
    foreignCurrencyId: null,
    amount: 10,
    amountCurrency: 0,
  };

  test('payments are grouped per method, real foreign currency and partner', () => {
    expect(
      aggregateMoveLinePayments([
        payment,
        { ...payment, amount: 5 },
        { ...payment, paymentMethodId: 2, paymentMethodName: 'Card', amount: 3 },
      ]),
    ).toEqual([
      {
        paymentMethodId: 1,
        foreignCurrencyId: null,
        partnerId: null,
        name: 'Cash',
        amount: 15,
        amountCurrency: 0,
      },
      {
        paymentMethodId: 2,
        foreignCurrencyId: null,
        partnerId: null,
        name: 'Card',
        amount: 3,
        amountCurrency: 0,
      },
    ]);
  });

  test('a payment in the order currency is not a foreign payment', () => {
    expect(
      aggregateMoveLinePayments([
        { ...payment, foreignCurrencyId: 1, amountCurrency: 10, amount: 10 },
      ])[0]!.foreignCurrencyId,
    ).toBeNull();
  });

  test('pay later is grouped per customer and named after it', () => {
    expect(
      aggregateMoveLinePayments(
        [
          {
            ...payment,
            paymentMethodType: 'pay_later',
            paymentMethodName: 'Customer Account',
            amount: 7,
            amountCurrency: 7,
          },
        ],
        null,
      ),
    ).toEqual([
      {
        paymentMethodId: 1,
        foreignCurrencyId: null,
        partnerId: 5,
        name: 'Customer Account - Alice',
        amount: 7,
        amountCurrency: 7,
      },
    ]);
  });
});
