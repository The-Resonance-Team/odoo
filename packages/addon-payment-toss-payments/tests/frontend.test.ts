import { describe, expect, test } from 'bun:test';

import {
  buildPaymentDetails,
  classifyPaymentError,
  getInlineFormValues,
  getPaymentFlow,
  parseInlineFormValues,
  sanitizeKoreanPhoneNumber,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/payment_toss_payments/static/src/interactions/payment_form.js

describe('getPaymentFlow', () => {
  test('Toss Payments forces the direct flow', () => {
    // _prepareInlineForm (:38-44) calls this._setPaymentFlow('direct').
    expect(getPaymentFlow('toss_payments', 'redirect')).toBe('direct');
  });

  test('another provider keeps the flow of the super call', () => {
    expect(getPaymentFlow('stripe', 'redirect')).toBe('redirect');
  });
});

describe('sanitizeKoreanPhoneNumber', () => {
  test('a mobile number keeps its digits', () => {
    // :129-143
    expect(sanitizeKoreanPhoneNumber('010-1234-5678')).toBe('01012345678');
  });

  test('the +82 country code becomes a leading zero', () => {
    expect(sanitizeKoreanPhoneNumber('+82 10-1234-5678')).toBe('01012345678');
    expect(sanitizeKoreanPhoneNumber('+821012345678')).toBe('01012345678');
  });

  test('a Seoul landline is accepted', () => {
    expect(sanitizeKoreanPhoneNumber('02-123-4567')).toBe('021234567');
  });

  test('another regional landline is accepted', () => {
    expect(sanitizeKoreanPhoneNumber('031-123-4567')).toBe('0311234567');
  });

  test('a number that is too long is rejected', () => {
    expect(sanitizeKoreanPhoneNumber('010-1234-56789')).toBe('');
  });

  test('a number that does not start like a Korean number is rejected', () => {
    expect(sanitizeKoreanPhoneNumber('123-456-7890')).toBe('');
  });

  test('an empty value is rejected', () => {
    expect(sanitizeKoreanPhoneNumber('')).toBe('');
    expect(sanitizeKoreanPhoneNumber(null)).toBe('');
    expect(sanitizeKoreanPhoneNumber(undefined)).toBe('');
  });
});

describe('buildPaymentDetails', () => {
  const input = {
    paymentMethodCode: 'card',
    amount: 750,
    reference: 'tx-1',
    orderName: 'tx-1',
    successUrl: 'https://shop.example.com/payment/toss-payments/success?access_token=t',
    failUrl: 'https://shop.example.com/payment/toss-payments/failure?access_token=t',
    partnerName: 'Jane',
    partnerEmail: 'jane@example.com',
    partnerPhone: '+821012345678',
  };

  test('the Toss payment details are built', () => {
    // _processDirectFlow (:74-110).
    expect(buildPaymentDetails(input)).toEqual({
      method: 'CARD',
      amount: { currency: 'KRW', value: 750 },
      orderId: 'tx-1',
      orderName: 'tx-1',
      successUrl: input.successUrl,
      failUrl: input.failUrl,
      customerName: 'Jane',
      customerEmail: 'jane@example.com',
      customerMobilePhone: '01012345678',
    });
  });

  test('an invalid phone number is left out', () => {
    // (:111-116) the SDK throws on invalid phone numbers.
    const details = buildPaymentDetails({ ...input, partnerPhone: 'not a phone' });
    expect('customerMobilePhone' in details).toBe(false);
  });

  test('a missing phone number is left out', () => {
    const details = buildPaymentDetails({ ...input, partnerPhone: null });
    expect('customerMobilePhone' in details).toBe(false);
  });
});

describe('classifyPaymentError', () => {
  test('USER_CANCEL is the user-cancel branch', () => {
    // (:112-120) _t("Payment not completed").
    expect(classifyPaymentError('USER_CANCEL')).toBe('user-cancel');
  });

  test('another code is the failure branch', () => {
    // _t("Payment processing failed").
    expect(classifyPaymentError('SOMETHING_ELSE')).toBe('failed');
    expect(classifyPaymentError(undefined)).toBe('failed');
  });
});

describe('parseInlineFormValues', () => {
  test('the serialized inline form values are read back', () => {
    // (:70-73) JSON.parse(radio.dataset['tossPaymentsInlineFormValues']).
    const serialized = JSON.stringify(getInlineFormValues('mock-client-key', 'card'));
    expect(parseInlineFormValues(serialized)).toEqual({
      client_key: 'mock-client-key',
      toss_payments_pm_code: 'CARD',
    });
  });

  test('missing keys get defaults', () => {
    expect(parseInlineFormValues('{}')).toEqual({ client_key: null, toss_payments_pm_code: '' });
  });
});
