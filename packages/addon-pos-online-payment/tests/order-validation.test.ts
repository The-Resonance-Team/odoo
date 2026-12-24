import { describe, expect, test } from 'bun:test';

import {
  checkRemainingOnlinePaymentLines,
  decideAfterPaidOrderSaved,
  getRemainingOnlinePaymentLines,
  invalidOnlinePaymentBody,
  invalidOnlinePaymentsBody,
  onlinePaymentsRequireCustomerEmail,
} from '@odoo/addon-pos-online-payment';

import type { ValidationPaymentLine } from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/static/src/app/utils/
// order_payment_validation.js (Odoo 20 @ 67611077d3ee).
const line = (overrides: Partial<ValidationPaymentLine>): ValidationPaymentLine => ({
  uuid: 'a',
  isSynced: true,
  paymentMethodType: 'online',
  paymentMethodName: 'Online',
  amount: 1,
  ...overrides,
});

describe('getRemainingOnlinePaymentLines (order_payment_validation.js:10-14)', () => {
  test('online lines that are not done', () => {
    expect(
      getRemainingOnlinePaymentLines([
        line({ uuid: 'a' }),
        line({ uuid: 'b', status: 'waiting' }),
        line({ uuid: 'c', status: 'done' }),
        line({ uuid: 'd', paymentMethodType: 'cash' }),
      ]).map((l) => l.uuid),
    ).toEqual(['a', 'b']);
  });
});

describe('checkRemainingOnlinePaymentLines (order_payment_validation.js:15-47)', () => {
  test('the total must be the unpaid amount', () => {
    expect(
      checkRemainingOnlinePaymentLines([line({ amount: 5 }), line({ amount: 3 })], 8, 0.01),
    ).toEqual({ ok: true });
  });

  test('a mismatch reports both totals', () => {
    expect(checkRemainingOnlinePaymentLines([line({ amount: 5 })], 9, 0.01)).toEqual({
      ok: false,
      reason: 'amount_mismatch',
      remainingAmount: 5,
      unpaidAmount: 9,
    });
  });

  test('a non-positive line is refused first', () => {
    expect(checkRemainingOnlinePaymentLines([line({ amount: 0 })], 0, 0.01)).toEqual({
      ok: false,
      reason: 'negative_amount',
      paymentMethodName: 'Online',
      amount: 0,
    });
    expect(checkRemainingOnlinePaymentLines([line({ amount: -2 })], 0, 0.01).ok).toBe(false);
  });

  test('done lines are ignored', () => {
    expect(
      checkRemainingOnlinePaymentLines([line({ amount: 5, status: 'done' })], 0, 0.01),
    ).toEqual({ ok: true });
  });

  test('the comparison is done at the currency rounding', () => {
    expect(checkRemainingOnlinePaymentLines([line({ amount: 8 })], 8.004, 0.01)).toEqual({
      ok: true,
    });
    expect(checkRemainingOnlinePaymentLines([line({ amount: 8 })], 8.006, 0.01).ok).toBe(false);
  });

  test('the dialog texts', () => {
    expect(invalidOnlinePaymentBody('Online', '$ 5.00')).toBe(
      'Online payments cannot have a negative amount (Online: $ 5.00).',
    );
    expect(invalidOnlinePaymentsBody('$ 8.00', '$ 9.00')).toBe(
      "The total amount of remaining online payments to execute ($ 8.00) doesn't correspond to the remaining unpaid amount of the order ($ 9.00).",
    );
  });
});

describe('customer email requirement (order_payment_validation.js:86-96)', () => {
  test('a requiring online payment needs a partner email', () => {
    const requiringLine = line({ paymentMethodCustomerRequired: true });
    expect(onlinePaymentsRequireCustomerEmail([requiringLine], null)).toBe(true);
    expect(onlinePaymentsRequireCustomerEmail([requiringLine], 'a@b.c')).toBe(false);
    expect(onlinePaymentsRequireCustomerEmail([line({})], null)).toBe(false);
  });
});

describe('afterPaidOrderSavedOnServer (order_payment_validation.js:193-260)', () => {
  const base = {
    orderId: 42,
    isInvoiceRequested: false,
    isPaidWithCash: false,
    hasChange: false,
    canOpenCashdrawer: true,
  };

  test('a missing saved order is a server error', () => {
    expect(decideAfterPaidOrderSaved({ ...base, orderJSON: null })).toEqual({
      kind: 'dialog',
      dialog: 'server_error',
    });
  });

  test('an empty or other order is a saving issue', () => {
    expect(decideAfterPaidOrderSaved({ ...base, orderJSON: [] })).toEqual({
      kind: 'dialog',
      dialog: 'order_saving_issue',
    });
    expect(decideAfterPaidOrderSaved({ ...base, orderJSON: [{ id: 43 }] })).toEqual({
      kind: 'dialog',
      dialog: 'order_saving_issue',
    });
  });

  test('the normal flow marks the order paid', () => {
    expect(decideAfterPaidOrderSaved({ ...base, orderJSON: [{ id: 42 }] })).toEqual({
      kind: 'ok',
      markOrderPaid: true,
      openCashbox: false,
      downloadAccountMoveId: null,
    });
  });

  test('cash or change opens the cash drawer when allowed', () => {
    expect(
      decideAfterPaidOrderSaved({ ...base, orderJSON: [{ id: 42 }], isPaidWithCash: true }),
    ).toEqual({ kind: 'ok', markOrderPaid: true, openCashbox: true, downloadAccountMoveId: null });
    const notAllowed = decideAfterPaidOrderSaved({
      ...base,
      orderJSON: [{ id: 42 }],
      hasChange: true,
      canOpenCashdrawer: false,
    });
    expect(notAllowed).toEqual({
      kind: 'ok',
      markOrderPaid: true,
      openCashbox: false,
      downloadAccountMoveId: null,
    });
  });

  test('a requested invoice downloads the generated move or reports the failure', () => {
    expect(
      decideAfterPaidOrderSaved({
        ...base,
        orderJSON: [{ id: 42, account_move: 7 }],
        isInvoiceRequested: true,
      }),
    ).toEqual({ kind: 'ok', markOrderPaid: true, openCashbox: false, downloadAccountMoveId: 7 });
    expect(
      decideAfterPaidOrderSaved({ ...base, orderJSON: [{ id: 42 }], isInvoiceRequested: true }),
    ).toEqual({
      kind: 'dialog',
      dialog: 'invoice_not_generated',
      markOrderPaid: true,
      openCashbox: false,
    });
  });
});
