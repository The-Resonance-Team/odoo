import { describe, expect, test } from 'bun:test';

import {
  inlineFormFlow,
  isFinalPaymentResponse,
  prepareRazorpayOptions,
} from '@odoo/addon-payment-razorpay';
import type { RazorpayHandlerResponse } from '@odoo/addon-payment-razorpay';

// static/src/interactions/payment_form.js (Odoo 20 @ 67611077d3ee).
describe('_prepareInlineForm', () => {
  test('Razorpay keeps the token flow and otherwise uses the direct flow', () => {
    expect(inlineFormFlow('razorpay', 'token')).toBe('token');
    expect(inlineFormFlow('razorpay', 'redirect')).toBe('direct');
    expect(inlineFormFlow('stripe', 'token')).toBeNull();
  });
});

describe('_prepareRazorpayOptions', () => {
  const processingValues = {
    razorpay_public_token: 'pub',
    razorpay_key_id: 'key',
    razorpay_customer_id: 'cust_123',
    razorpay_order_id: 'order_789',
    reference: 'Test Transaction',
    is_tokenize_request: true,
  };

  test('a final payment response is one with all three fields', () => {
    expect(
      isFinalPaymentResponse({
        razorpay_payment_id: 'pay_123',
        razorpay_order_id: 'order_789',
        razorpay_signature: 'sig',
      }),
    ).toBe(true);
    expect(isFinalPaymentResponse({ razorpay_payment_id: 'pay_123' })).toBe(false);
  });

  test('the options override the processing values with SDK keys', () => {
    const options = prepareRazorpayOptions(processingValues, {
      onFinalPayment: () => {},
      onDismiss: () => {},
    });
    expect(options).toMatchObject({
      razorpay_order_id: 'order_789',
      key: 'pub',
      customer_id: 'cust_123',
      order_id: 'order_789',
      description: 'Test Transaction',
      recurring: '1',
    });
  });

  test('the key falls back to the key id and recurring follows tokenization', () => {
    const options = prepareRazorpayOptions(
      { ...processingValues, razorpay_public_token: null, is_tokenize_request: false },
      { onFinalPayment: () => {}, onDismiss: () => {} },
    );
    expect(options.key).toBe('key');
    expect(options.recurring).toBe('0');
  });

  test('the handler acts only on a final response and the modal dismisses', () => {
    const finals: RazorpayHandlerResponse[] = [];
    let dismissed = 0;
    const options = prepareRazorpayOptions(processingValues, {
      onFinalPayment: (response) => finals.push(response),
      onDismiss: () => {
        dismissed += 1;
      },
    });
    const handler = options.handler as (response: RazorpayHandlerResponse) => void;
    handler({ razorpay_payment_id: 'pay_123' });
    expect(finals).toHaveLength(0);
    const final = {
      razorpay_payment_id: 'pay_123',
      razorpay_order_id: 'order_789',
      razorpay_signature: 'sig',
    };
    handler(final);
    expect(finals).toEqual([final]);
    (options.modal as { ondismiss: () => void }).ondismiss();
    expect(dismissed).toBe(1);
  });
});
