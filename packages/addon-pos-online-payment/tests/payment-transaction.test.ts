import { describe, expect, test } from 'bun:test';

import {
  buildPosOnlinePaymentValues,
  buildTransactionPaymentUpdateValues,
  computeReferencePrefix,
  isNonPositiveOnlinePaymentAmount,
  missingOnlinePaymentMessage,
  missingOnlinePaymentMethodMessage,
  negativeOnlinePaymentAmountMessage,
  onlinePaymentsNotification,
  posOrderAction,
  shouldProcessPosOnlinePayment,
  shouldProcessSavedOrder,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/models/payment_transaction.py
// and models/account_payment.py (Odoo 20 @ 67611077d3ee).
describe('_compute_reference_prefix (payment_transaction.py:13-25)', () => {
  test('the POS order reference when known, null to delegate', () => {
    expect(computeReferencePrefix('Order 00001-001-0001')).toBe('Order 00001-001-0001');
    expect(computeReferencePrefix(null)).toBeNull();
    expect(computeReferencePrefix(undefined)).toBeNull();
  });
});

describe('_process_pos_online_payment guard (payment_transaction.py:32-70)', () => {
  test('an authorized or done transaction linked to a POS order', () => {
    expect(shouldProcessPosOnlinePayment({ state: 'authorized', posOrderId: 1 })).toBe(true);
    expect(shouldProcessPosOnlinePayment({ state: 'done', posOrderId: 1 })).toBe(true);
  });

  test('draft, no order or an accounting payment already on an order is skipped', () => {
    expect(shouldProcessPosOnlinePayment({ state: 'draft', posOrderId: 1 })).toBe(false);
    expect(shouldProcessPosOnlinePayment({ state: 'done', posOrderId: null })).toBe(false);
    expect(
      shouldProcessPosOnlinePayment({ state: 'done', posOrderId: 1, paymentPosOrderId: 2 }),
    ).toBe(false);
  });

  test('a non-positive amount is the negative amount error', () => {
    expect(isNonPositiveOnlinePaymentAmount(0, 0.01)).toBe(true);
    expect(isNonPositiveOnlinePaymentAmount(-3, 0.01)).toBe(true);
    expect(isNonPositiveOnlinePaymentAmount(0.01, 0.01)).toBe(false);
    expect(isNonPositiveOnlinePaymentAmount(0.004, 0.01)).toBe(true);
  });

  test('the error messages carry the transaction id', () => {
    expect(negativeOnlinePaymentAmountMessage(5)).toBe(
      'The payment transaction (5) has a negative amount.',
    );
    expect(missingOnlinePaymentMessage(5)).toContain('tx.id=5');
    expect(missingOnlinePaymentMethodMessage(5)).toContain(
      'online payment method could not be found',
    );
  });

  test('the POS payment values', () => {
    expect(
      buildPosOnlinePaymentValues({
        amount: 10,
        paymentDate: '2026-01-01 10:00:00',
        paymentMethodId: 7,
        onlineAccountPaymentId: 11,
        posOrderId: 42,
      }),
    ).toEqual({
      amount: 10,
      payment_date: '2026-01-01 10:00:00',
      payment_method_id: 7,
      online_account_payment_id: 11,
      pos_order_id: 42,
    });
  });

  test('the transaction accounting payment update values', () => {
    expect(
      buildTransactionPaymentUpdateValues({ paymentMethodId: 7, posOrderId: 42, posSessionId: 3 }),
    ).toEqual({ pos_payment_method_id: 7, pos_order_id: 42, pos_session_id: 3 });
  });

  test('a draft order that is now paid is processed', () => {
    expect(shouldProcessSavedOrder('draft', true)).toBe(true);
    expect(shouldProcessSavedOrder('draft', false)).toBe(false);
    expect(shouldProcessSavedOrder('paid', true)).toBe(false);
  });

  test('the bus notification only carries the order id', () => {
    expect(onlinePaymentsNotification(42)).toEqual({
      channel: 'ONLINE_PAYMENTS_NOTIFICATION',
      message: { id: 42 },
    });
  });
});

describe('action_view_pos_order (payment_transaction.py:71-84, account_payment.py:12-25)', () => {
  test('the window action on the linked order', () => {
    expect(posOrderAction(42)).toEqual({
      name: 'POS Order',
      type: 'ir.actions.act_window',
      res_model: 'pos.order',
      target: 'current',
      res_id: 42,
      view_mode: 'form',
    });
  });
});
