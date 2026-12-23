import { describe, expect, test } from 'bun:test';

import { kioskQrSettlementPlan } from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from models/pos_payment_method.py:201-224 (Odoo 20 @ 67611077d3ee).
const NOW = new Date('2026-01-01T12:00:00.000Z');

describe('kioskQrSettlementPlan', () => {
  test('a draft order gets one payment for its total and is marked paid', () => {
    expect(kioskQrSettlementPlan({ id: 7, state: 'draft', amountTotal: 50_000 }, 3, NOW)).toEqual({
      registerPayment: true,
      payment: {
        amount: 50_000,
        payment_date: NOW,
        payment_method_id: 3,
        pos_order_id: 7,
      },
      markOrderPaid: true,
      sendPaymentResult: 'Success',
    });
  });

  test('any other state skips the payment but still notifies the kiosk', () => {
    for (const state of ['paid', 'done', 'cancel']) {
      expect(kioskQrSettlementPlan({ id: 7, state, amountTotal: 50_000 }, 3, NOW)).toEqual({
        registerPayment: false,
        payment: null,
        markOrderPaid: false,
        sendPaymentResult: 'Success',
      });
    }
  });
});
