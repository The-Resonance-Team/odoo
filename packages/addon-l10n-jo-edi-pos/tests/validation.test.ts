import { describe, expect, test } from 'bun:test';

import {
  joPosErrorNotification,
  joPosFieldErrors,
  joPosSendDecision,
  joPosValidationErrors,
  type JoPosFieldErrorInput,
} from '@odoo/addon-l10n-jo-edi-pos';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models/pos_order.py:91-163
// (Odoo 20 @ 67611077d3ee) and the Odoo tests test_mandatory_customer and
// test_different_payment_methods. English source messages only.

function input(overrides: Partial<JoPosFieldErrorInput> = {}): JoPosFieldErrorInput {
  return {
    hasRefundedOrder: false,
    refundedOrderState: null,
    returnReason: null,
    lines: [{ priceUnit: 10, quantity: 1, taxCount: 0 }],
    paymentType: 'cash',
    hasPartner: true,
    amountTotalJod: 100,
    taxPayerType: 'income',
    ...overrides,
  };
}

const REFUND_NOT_SENT =
  'Refunded order was not sent to JoFotara. Please submit the original order to JoFotara first and try again.';
const MISSING_REASON = 'Refund order must have a return reason';
const NEGATIVE_LINES =
  'Downpayments, global discounts, and negative lines are not supported at the moment. To revert this order, please go to Orders > Select the Order > Refund or create a Return from the backend by going to Orders > Select the Order > Return';
const PAYMENT_METHODS =
  "Please select the payment methods that are consistent with the value set in 'JoFotara Cash'. If set, the payment method is Cash. If empty, then it is Receivable.";
const CUSTOMER_REQUIRED =
  'Customer is required on either Receivable or more than 10,000 JOD Cash Orders.';

describe('POS field errors (pos_order.py:91-118)', () => {
  test('a clean order has no errors', () => {
    expect(joPosFieldErrors(input())).toEqual([]);
  });

  test('a refund requires a sent original and a return reason, in that order', () => {
    expect(
      joPosFieldErrors(
        input({
          hasRefundedOrder: true,
          refundedOrderState: 'to_send',
          returnReason: null,
        }),
      ),
    ).toEqual([REFUND_NOT_SENT, MISSING_REASON]);
  });

  test('a sent or demo original with a reason passes', () => {
    for (const state of ['sent', 'demo']) {
      expect(
        joPosFieldErrors(
          input({ hasRefundedOrder: true, refundedOrderState: state, returnReason: 'change' }),
        ),
      ).toEqual([]);
    }
  });

  test('a negative price unit is always refused', () => {
    expect(
      joPosFieldErrors(input({ lines: [{ priceUnit: -1, quantity: -1, taxCount: 0 }] })),
    ).toContain(NEGATIVE_LINES);
  });

  test('a negative quantity is refused only outside a refund', () => {
    const line = { priceUnit: 10, quantity: -1, taxCount: 0 };
    expect(joPosFieldErrors(input({ lines: [line] }))).toContain(NEGATIVE_LINES);
    expect(
      joPosFieldErrors(
        input({
          hasRefundedOrder: true,
          refundedOrderState: 'sent',
          returnReason: 'reason',
          lines: [line],
        }),
      ),
    ).toEqual([]);
  });

  test('mixed or missing payment methods are refused instead of the customer check', () => {
    expect(joPosFieldErrors(input({ paymentType: null, hasPartner: false }))).toEqual([
      PAYMENT_METHODS,
    ]);
  });

  test('a receivable order needs a customer', () => {
    expect(joPosFieldErrors(input({ paymentType: 'receivable', hasPartner: false }))).toEqual([
      CUSTOMER_REQUIRED,
    ]);
    expect(joPosFieldErrors(input({ paymentType: 'receivable', hasPartner: true }))).toEqual([]);
  });

  test('a cash order needs a customer above 10,000 JOD', () => {
    // The Odoo test matrix converts USD at 1 USD = 2 JOD.
    expect(joPosFieldErrors(input({ hasPartner: false, amountTotalJod: 10_000 }))).toEqual([]);
    expect(joPosFieldErrors(input({ hasPartner: false, amountTotalJod: 10_001 }))).toEqual([
      CUSTOMER_REQUIRED,
    ]);
    expect(joPosFieldErrors(input({ hasPartner: false, amountTotalJod: 20_000 }))).toEqual([
      CUSTOMER_REQUIRED,
    ]);
    expect(joPosFieldErrors(input({ hasPartner: true, amountTotalJod: 20_000 }))).toEqual([]);
  });

  test('the 10,000 threshold compares at JOD rounding (0.001)', () => {
    expect(joPosFieldErrors(input({ hasPartner: false, amountTotalJod: 10_000.0004 }))).toEqual([]);
    expect(joPosFieldErrors(input({ hasPartner: false, amountTotalJod: 10_000.0009 }))).toEqual([
      CUSTOMER_REQUIRED,
    ]);
  });

  test('one tax message per line, according to the taxpayer type', () => {
    const oneTax = { priceUnit: 10, quantity: 1, taxCount: 1 };
    const twoTaxes = { priceUnit: 10, quantity: 1, taxCount: 2 };
    expect(joPosFieldErrors(input({ lines: [oneTax], taxPayerType: 'income' }))).toEqual([
      'No taxes are allowed on order lines for taxpayers unregistered in the sales tax',
    ]);
    expect(joPosFieldErrors(input({ lines: [twoTaxes], taxPayerType: 'income' }))).toHaveLength(1);
    expect(
      joPosFieldErrors(input({ lines: [{ ...oneTax, taxCount: 0 }], taxPayerType: 'sales' })),
    ).toEqual([
      'One general tax per order line is expected for taxpayers registered in the sales tax',
    ]);
    expect(joPosFieldErrors(input({ lines: [oneTax], taxPayerType: 'sales' }))).toEqual([]);
    expect(
      joPosFieldErrors(input({ lines: [{ ...oneTax, taxCount: 1 }], taxPayerType: 'special' })),
    ).toEqual([
      'One special and one general tax per order line are expected for taxpayers registered in the special tax',
    ]);
    expect(joPosFieldErrors(input({ lines: [twoTaxes], taxPayerType: 'special' }))).toEqual([]);
  });

  test('the tax check repeats for every defective line', () => {
    const bad = { priceUnit: 10, quantity: 1, taxCount: 1 };
    expect(joPosFieldErrors(input({ lines: [bad, bad], taxPayerType: 'income' }))).toHaveLength(2);
  });
});

describe('POS validation and send (pos_order.py:120-163)', () => {
  test('validation errors are the config errors then the field errors', () => {
    expect(joPosValidationErrors(['config'], ['field'])).toEqual(['config', 'field']);
  });

  test('a validation error keeps the order To Send and disables invoicing', () => {
    expect(joPosSendDecision({ validationErrors: ['first', 'second'], demoMode: false })).toEqual({
      outcome: 'error',
      error: 'first\nsecond',
      state: 'to_send',
      toInvoice: false,
    });
  });

  test('the web-service error is used when validation passes', () => {
    expect(
      joPosSendDecision({ validationErrors: [], submitError: 'HTTP 500', demoMode: false }),
    ).toMatchObject({ outcome: 'error', error: 'HTTP 500', state: 'to_send' });
  });

  test('validation errors win over the web-service error', () => {
    expect(
      joPosSendDecision({
        validationErrors: ['invalid'],
        submitError: 'HTTP 500',
        demoMode: false,
      }),
    ).toMatchObject({ error: 'invalid' });
  });

  test('success marks the order sent or demo and clears the error', () => {
    expect(joPosSendDecision({ validationErrors: [], demoMode: false })).toEqual({
      outcome: 'sent',
      state: 'sent',
      error: null,
      message: 'E-invoice (JoFotara) submitted successfully.',
    });
    expect(joPosSendDecision({ validationErrors: [], demoMode: true })).toMatchObject({
      outcome: 'sent',
      state: 'demo',
    });
    expect(
      joPosSendDecision({ validationErrors: [], submitError: '', demoMode: false }),
    ).toMatchObject({ outcome: 'sent' });
  });

  test('the error notification is the danger client action', () => {
    expect(joPosErrorNotification('broken')).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'danger',
        message: 'broken',
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});
