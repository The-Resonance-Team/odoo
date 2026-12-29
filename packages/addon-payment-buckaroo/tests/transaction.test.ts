import { describe, expect, test } from 'bun:test';

import {
  MISSING_TRANSACTION_KEYS_MESSAGE,
  cultureFromLang,
  extractAmountData,
  extractReference,
  getSpecificRenderingValues,
  getStatusCode,
  getStatusErrorMessage,
  getTransactionState,
  planApplyUpdates,
  resolvePaymentMethodCode,
  type BuckarooTransactionState,
} from '../index';

describe('getSpecificRenderingValues', () => {
  test('builds the signed redirect values (Odoo test_redirect_form_values)', () => {
    const values = getSpecificRenderingValues({
      providerCode: 'buckaroo',
      isLive: false,
      websiteKey: 'dummy',
      secretKey: 'test_key_123',
      amount: 1111.11,
      currencyName: 'EUR',
      reference: 'Test Transaction',
      baseUrl: 'http://127.0.0.1:8069',
      partnerLang: 'en_US',
    });
    expect(values).toEqual({
      apiUrl: 'https://testcheckout.buckaroo.nl/html/',
      urlParams: {
        Brq_websitekey: 'dummy',
        Brq_amount: 1111.11,
        Brq_currency: 'EUR',
        Brq_invoicenumber: 'Test Transaction',
        Brq_return: 'http://127.0.0.1:8069/payment/buckaroo/return',
        Brq_returncancel: 'http://127.0.0.1:8069/payment/buckaroo/return',
        Brq_returnerror: 'http://127.0.0.1:8069/payment/buckaroo/return',
        Brq_returnreject: 'http://127.0.0.1:8069/payment/buckaroo/return',
        Brq_culture: 'en-US',
        Brq_signature: 'dacc220c3087edcc1200a38a6db0191c823e7f69',
      },
    });
  });

  test('returns null for another provider so the caller keeps super()', () => {
    const values = getSpecificRenderingValues({
      providerCode: 'stripe',
      isLive: false,
      websiteKey: 'dummy',
      secretKey: 'test_key_123',
      amount: 1111.11,
      currencyName: 'EUR',
      reference: 'Test Transaction',
      baseUrl: 'http://127.0.0.1:8069',
    });
    expect(values).toBeNull();
  });

  test('omits Brq_culture when the partner has no language', () => {
    const values = getSpecificRenderingValues({
      providerCode: 'buckaroo',
      isLive: true,
      websiteKey: 'dummy',
      secretKey: 'test_key_123',
      amount: 25,
      currencyName: 'EUR',
      reference: 'REF',
      baseUrl: 'https://example.com',
      partnerLang: null,
    });
    expect(values?.apiUrl).toBe('https://checkout.buckaroo.nl/html/');
    expect(values?.urlParams.Brq_culture).toBeUndefined();
  });
});

describe('cultureFromLang', () => {
  test('turns the Odoo locale separator into a dash', () => {
    expect(cultureFromLang('en_US')).toBe('en-US');
    expect(cultureFromLang('nl_BE')).toBe('nl-BE');
  });

  test('returns null for a missing language', () => {
    expect(cultureFromLang(null)).toBeNull();
    expect(cultureFromLang('')).toBeNull();
  });
});

describe('extractReference', () => {
  test('reads the Buckaroo invoice number', () => {
    expect(extractReference({ brq_invoicenumber: 'Test Transaction' })).toBe('Test Transaction');
  });

  test('returns null when the notification has no invoice number', () => {
    expect(extractReference({})).toBeNull();
  });
});

describe('extractAmountData', () => {
  test('parses the amount and keeps the currency code', () => {
    expect(extractAmountData({ brq_amount: '1111.11', brq_currency: 'EUR' })).toEqual({
      amount: 1111.11,
      currencyCode: 'EUR',
    });
  });

  test('throws like float(None) when the amount is missing', () => {
    expect(() => extractAmountData({ brq_currency: 'EUR' })).toThrow();
  });
});

describe('getStatusCode', () => {
  test('parses the status code string', () => {
    expect(getStatusCode({ brq_statuscode: '190' })).toBe(190);
  });

  test('falls back to 0 for a missing or empty status code', () => {
    expect(getStatusCode({})).toBe(0);
    expect(getStatusCode({ brq_statuscode: '' })).toBe(0);
  });

  test('throws like int("2x") for a non-numeric code', () => {
    expect(() => getStatusCode({ brq_statuscode: '2x' })).toThrow();
  });
});

describe('getTransactionState', () => {
  const cases: readonly [number, BuckarooTransactionState][] = [
    [790, 'pending'],
    [791, 'pending'],
    [792, 'pending'],
    [793, 'pending'],
    [190, 'done'],
    [890, 'cancel'],
    [891, 'cancel'],
    [690, 'refused'],
    [490, 'error'],
    [491, 'error'],
    [492, 'error'],
    [2, 'unknown'],
    [0, 'unknown'],
  ];

  test.each(cases)('maps status code %i to %s', (statusCode, state) => {
    expect(getTransactionState(statusCode)).toBe(state);
  });
});

describe('getStatusErrorMessage', () => {
  test('explains a refused payment', () => {
    expect(getStatusErrorMessage(690)).toBe(
      'Your payment was refused (code 690). Please try again.',
    );
  });

  test('reports the code of an error', () => {
    expect(getStatusErrorMessage(490)).toBe('Code: 490');
  });

  test('reports an unknown status code', () => {
    expect(getStatusErrorMessage(2)).toBe('Unknown status code: 2.');
  });

  test('returns null when the code does not set an error', () => {
    expect(getStatusErrorMessage(190)).toBeNull();
    expect(getStatusErrorMessage(790)).toBeNull();
    expect(getStatusErrorMessage(890)).toBeNull();
  });
});

describe('resolvePaymentMethodCode', () => {
  test('maps a Buckaroo code back to the generic code', () => {
    expect(resolvePaymentMethodCode('mastercard')).toBe('card');
    expect(resolvePaymentMethodCode('CarteBancaire')).toBe('cartes_bancaires');
  });

  test('keeps an unmapped code', () => {
    expect(resolvePaymentMethodCode('some_new_method')).toBe('some_new_method');
  });
});

describe('planApplyUpdates', () => {
  test('reports missing transaction keys', () => {
    expect(planApplyUpdates({ brq_statuscode: '190' })).toEqual({
      kind: 'missing-transaction-keys',
      errorMessage: MISSING_TRANSACTION_KEYS_MESSAGE,
    });
  });

  test('keeps the first comma-separated transaction key and maps the method', () => {
    const plan = planApplyUpdates({
      brq_transactions: 'KEY1,KEY2',
      brq_payment_method: 'mastercard',
      brq_statuscode: '190',
    });
    expect(plan).toEqual({
      kind: 'update',
      providerReference: 'KEY1',
      paymentMethodCode: 'card',
      statusCode: 190,
      state: 'done',
      errorMessage: null,
    });
  });

  test('plans the error state of an unknown status code (Odoo test_feedback_processing, code 2)', () => {
    const plan = planApplyUpdates({
      brq_transactions: 'KEY1',
      brq_payment_method: 'paypal',
      brq_statuscode: '2',
    });
    expect(plan).toEqual({
      kind: 'update',
      providerReference: 'KEY1',
      paymentMethodCode: 'paypal',
      statusCode: 2,
      state: 'unknown',
      errorMessage: 'Unknown status code: 2.',
    });
  });

  test('leaves the payment method null when the notification has none', () => {
    const plan = planApplyUpdates({ brq_transactions: 'KEY1', brq_statuscode: '790' });
    expect(plan).toEqual({
      kind: 'update',
      providerReference: 'KEY1',
      paymentMethodCode: null,
      statusCode: 790,
      state: 'pending',
      errorMessage: null,
    });
  });
});
