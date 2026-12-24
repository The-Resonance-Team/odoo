import { describe, expect, test } from 'bun:test';

import {
  getMandateMaxAmount,
  limitExceedWarning,
  mandateMaxAmountInr,
  warningMandateMaxAmountInr,
} from '@odoo/addon-payment-razorpay';

// payment_transaction.py:164-197 and payment_token.py:12-53.
describe('mandate caps', () => {
  test('the transaction cap defaults to 100000 INR', () => {
    expect(mandateMaxAmountInr('card')).toBe(1000000);
    expect(mandateMaxAmountInr('upi')).toBe(100000);
    expect(mandateMaxAmountInr('other')).toBe(100000);
    expect(mandateMaxAmountInr(null)).toBe(100000);
  });

  test('the token warning cap defaults to the card cap', () => {
    expect(warningMandateMaxAmountInr('upi')).toBe(100000);
    expect(warningMandateMaxAmountInr('other')).toBe(1000000);
  });

  test('the mandate max is the converted cap, lowered by 1.5*amount or 5*MRR', () => {
    expect(
      getMandateMaxAmount({
        paymentMethodCode: 'card',
        mandateValues: {},
        convertInrToCurrency: (amount) => amount,
      }),
    ).toBe(1000000);
    expect(
      getMandateMaxAmount({
        paymentMethodCode: 'card',
        mandateValues: { amount: 100, MRR: 10 },
        convertInrToCurrency: (amount) => amount,
      }),
    ).toBe(150);
    expect(
      getMandateMaxAmount({
        paymentMethodCode: 'upi',
        mandateValues: { amount: 100, MRR: 1000 },
        convertInrToCurrency: (amount) => amount * 2,
      }),
    ).toBe(5000);
    // Only one of the two mandate values: the cap is kept.
    expect(
      getMandateMaxAmount({
        paymentMethodCode: 'card',
        mandateValues: { amount: 1 },
        convertInrToCurrency: (amount) => amount,
      }),
    ).toBe(1000000);
  });
});

describe('limit exceeded warning', () => {
  test('no warning without an amount, for another provider, or within the cap', () => {
    expect(
      limitExceedWarning({
        amount: 0,
        providerCode: 'razorpay',
        mandateMaxAmount: 1,
        currencySymbol: '₹',
      }),
    ).toBe('');
    expect(
      limitExceedWarning({
        amount: 10,
        providerCode: 'stripe',
        mandateMaxAmount: 1,
        currencySymbol: '$',
      }),
    ).toBe('');
    expect(
      limitExceedWarning({
        amount: 10,
        providerCode: 'razorpay',
        mandateMaxAmount: 10,
        currencySymbol: '₹',
      }),
    ).toBe('');
  });

  test('the cap is rounded HALF-UP to a whole unit and printed like Python', () => {
    expect(
      limitExceedWarning({
        amount: 1000001,
        providerCode: 'razorpay',
        mandateMaxAmount: 1000000.4,
        currencySymbol: '₹',
      }),
    ).toBe('You can not pay amounts greater than ₹ 1000000.0 with this payment method');
    expect(
      limitExceedWarning({
        amount: 1001,
        providerCode: 'razorpay',
        mandateMaxAmount: 999.5,
        currencySymbol: '₹',
      }),
    ).toBe('You can not pay amounts greater than ₹ 1000.0 with this payment method');
  });
});
