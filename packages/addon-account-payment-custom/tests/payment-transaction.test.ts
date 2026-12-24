import { describe, expect, test } from 'bun:test';

import { shouldCreatePayment } from '@odoo/addon-account-payment-custom';

// Source: odoo-old/addons/account_payment_custom/models/payment_transaction.py
// (Odoo 20 @ 67611077d3ee), _should_create_payment (:11-13).

describe('_should_create_payment (:11-13)', () => {
  test('no payment for Pay on Invoice', () => {
    expect(
      shouldCreatePayment({ baseShouldCreate: true, paymentMethodCode: 'pay_on_invoice' }),
    ).toBe(false);
  });

  test('other methods keep the base decision', () => {
    expect(
      shouldCreatePayment({ baseShouldCreate: true, paymentMethodCode: 'wire_transfer' }),
    ).toBe(true);
    expect(
      shouldCreatePayment({ baseShouldCreate: false, paymentMethodCode: 'wire_transfer' }),
    ).toBe(false);
  });

  test('an unset method keeps the base decision', () => {
    expect(shouldCreatePayment({ baseShouldCreate: true, paymentMethodCode: null })).toBe(true);
  });
});
