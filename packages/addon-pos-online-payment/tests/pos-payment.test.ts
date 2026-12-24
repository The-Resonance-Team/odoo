import { describe, expect, test } from 'bun:test';

import {
  NON_ONLINE_PAYMENT_WITH_ONLINE_ACCOUNTING_PAYMENT,
  ONLINE_PAYMENT_ESSENTIAL_DATA,
  ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT,
  planPosPaymentMethodIdCheck,
  validatePosPaymentCreation,
  validatePosPaymentWrite,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/models/pos_payment.py
// (Odoo 20 @ 67611077d3ee).
describe('validatePosPaymentCreation (pos_payment.py:16-42)', () => {
  const context = { onlinePaymentMethodIds: [7], accountPaymentIds: [11, 12] };

  test('an online payment method requires an accounting payment', () => {
    expect(() => validatePosPaymentCreation([{ payment_method_id: 7 }], context)).toThrow(
      ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT,
    );
  });

  test('one missing accounting payment in the group rejects the group', () => {
    expect(() =>
      validatePosPaymentCreation(
        [
          { payment_method_id: 7, online_account_payment_id: 11 },
          { payment_method_id: 7, online_account_payment_id: null },
        ],
        context,
      ),
    ).toThrow(ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT);
  });

  test('the accounting payment must exist', () => {
    expect(() =>
      validatePosPaymentCreation(
        [{ payment_method_id: 7, online_account_payment_id: 99 }],
        context,
      ),
    ).toThrow(ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT);
  });

  test('an existing accounting payment passes', () => {
    expect(() =>
      validatePosPaymentCreation(
        [
          { payment_method_id: 7, online_account_payment_id: 11 },
          { payment_method_id: 7, online_account_payment_id: 11 },
        ],
        context,
      ),
    ).not.toThrow();
  });

  test('a non-online method may not carry an online accounting payment', () => {
    expect(() =>
      validatePosPaymentCreation(
        [{ payment_method_id: 5, online_account_payment_id: 11 }],
        context,
      ),
    ).toThrow(NON_ONLINE_PAYMENT_WITH_ONLINE_ACCOUNTING_PAYMENT);
  });

  test('a non-online method without one passes, a false id counts as none', () => {
    expect(() => validatePosPaymentCreation([{ payment_method_id: 5 }], context)).not.toThrow();
    expect(() =>
      validatePosPaymentCreation([{ payment_method_id: 5, online_account_payment_id: 0 }], context),
    ).not.toThrow();
  });

  test('an empty values list passes', () => {
    expect(() => validatePosPaymentCreation([], context)).not.toThrow();
  });
});

describe('validatePosPaymentWrite (pos_payment.py:44-47)', () => {
  const onlinePayment = [{ online_account_payment_id: 11, payment_method_type: 'online' }];
  const plainPayment = [{ online_account_payment_id: null, payment_method_type: 'cash' }];

  test('an essential field on an online payment raises', () => {
    for (const field of [
      'amount',
      'payment_date',
      'payment_method_id',
      'online_account_payment_id',
      'pos_order_id',
    ]) {
      expect(() => validatePosPaymentWrite({ [field]: null }, onlinePayment)).toThrow(
        ONLINE_PAYMENT_ESSENTIAL_DATA,
      );
    }
  });

  test('the key counts even with a false value', () => {
    expect(() => validatePosPaymentWrite({ amount: false }, onlinePayment)).toThrow(
      ONLINE_PAYMENT_ESSENTIAL_DATA,
    );
  });

  test('a non-essential field is allowed', () => {
    expect(() => validatePosPaymentWrite({ note: 'x' }, onlinePayment)).not.toThrow();
  });

  test('essential fields on a non-online payment are allowed', () => {
    expect(() => validatePosPaymentWrite({ amount: 3 }, plainPayment)).not.toThrow();
  });

  test('the method type decides, not the accounting payment', () => {
    expect(() =>
      validatePosPaymentWrite({ amount: 3 }, [
        { online_account_payment_id: null, payment_method_type: 'online' },
      ]),
    ).toThrow(ONLINE_PAYMENT_ESSENTIAL_DATA);
  });
});

describe('planPosPaymentMethodIdCheck (pos_payment.py:49-56)', () => {
  test('splits online payments and flags an unexpected online method', () => {
    const plan = planPosPaymentMethodIdCheck([
      {
        payment_method_id: 7,
        payment_method_type: 'online',
        pos_order_online_payment_method_id: 7,
      },
      {
        payment_method_id: 8,
        payment_method_type: 'online',
        pos_order_online_payment_method_id: 7,
      },
      { payment_method_id: 3, payment_method_type: 'cash' },
    ]);
    expect(plan.onlinePayments).toHaveLength(2);
    expect(plan.otherPayments).toHaveLength(1);
    expect(plan.hasUnexpectedOnlinePaymentMethod).toBe(true);
  });

  test('no online payment means no warning and everything to the base check', () => {
    const plan = planPosPaymentMethodIdCheck([
      { payment_method_id: 3, payment_method_type: 'cash' },
    ]);
    expect(plan.onlinePayments).toHaveLength(0);
    expect(plan.otherPayments).toHaveLength(1);
    expect(plan.hasUnexpectedOnlinePaymentMethod).toBe(false);
  });
});
