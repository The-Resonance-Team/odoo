import { describe, expect, test } from 'bun:test';

import {
  MISSING_STATUS_MESSAGE,
  applyUpdatesPlan,
  buildRedirectParams,
  extractAmountData,
  extractReference,
  invalidStatusMessage,
  languageCode,
  paymentMethodCode,
  transactionStatus,
} from '@odoo/addon-payment-aps';

// The APSCommon.payment_data fixture of payment_aps/tests/common.py, shortened
// to the keys the decisions read.
const paymentData = {
  amount: '111111',
  currency: 'USD',
  fort_id: '169996210006464984',
  merchant_reference: 'Test Transaction',
  payment_option: 'VISA',
  response_message: 'Success',
  status: '14',
};

describe('_apply_updates status classification (payment_transaction.py:92-99)', () => {
  test('the mapping: 19 pending, 14 done, anything else unsupported', () => {
    expect(transactionStatus('19')).toBe('pending');
    expect(transactionStatus('14')).toBe('done');
    expect(transactionStatus('14000')).toBe('unsupported');
    expect(transactionStatus('00')).toBe('unsupported');
  });

  test('an absent or empty status is missing', () => {
    expect(transactionStatus(undefined)).toBe('missing');
    expect(transactionStatus(null)).toBe('missing');
    expect(transactionStatus('')).toBe('missing');
  });
});

describe('applyUpdatesPlan (payment_transaction.py:78-112)', () => {
  test('successful data plans a done transaction', () => {
    // test_payment_transaction.py::test_processing_payment_data_confirms_transaction
    expect(applyUpdatesPlan(paymentData)).toEqual({
      providerReference: '169996210006464984',
      paymentMethodCode: 'visa',
      status: 'done',
      errorMessage: null,
    });
  });

  test('pending data plans a pending transaction', () => {
    expect(applyUpdatesPlan({ ...paymentData, status: '19' })).toMatchObject({
      status: 'pending',
      errorMessage: null,
    });
  });

  test('missing status plans the missing-state error', () => {
    expect(applyUpdatesPlan({})).toEqual({
      providerReference: null,
      paymentMethodCode: '',
      status: 'missing',
      errorMessage: MISSING_STATUS_MESSAGE,
    });
  });

  test('unsupported status plans an error with its reason', () => {
    expect(
      applyUpdatesPlan({ ...paymentData, status: 'XX', response_message: 'Declined' }),
    ).toEqual({
      providerReference: '169996210006464984',
      paymentMethodCode: 'visa',
      status: 'unsupported',
      errorMessage: "Received invalid transaction status XX and reason 'Declined'.",
    });
  });

  test('a missing reason renders as Python None', () => {
    expect(invalidStatusMessage('XX', undefined)).toBe(
      "Received invalid transaction status XX and reason 'None'.",
    );
    expect(invalidStatusMessage('XX', null)).toBe(
      "Received invalid transaction status XX and reason 'None'.",
    );
    expect(invalidStatusMessage('XX', '')).toBe(
      "Received invalid transaction status XX and reason ''.",
    );
  });

  test('the payment option is lower-cased for the method lookup', () => {
    expect(paymentMethodCode('VISA')).toBe('visa');
    expect(paymentMethodCode('')).toBe('');
  });
});

describe('_extract_reference (payment_transaction.py:71-76)', () => {
  test('aps returns merchant_reference', () => {
    expect(extractReference('aps', paymentData)).toBe('Test Transaction');
  });

  test('aps without a reference returns null', () => {
    expect(extractReference('aps', {})).toBeNull();
  });

  test('another provider returns null for the base implementation', () => {
    expect(extractReference('stripe', paymentData)).toBeNull();
  });
});

describe('_extract_amount_data (payment_transaction.py:114-121)', () => {
  test('minor units become major units and the currency is kept', () => {
    expect(extractAmountData(paymentData, 2)).toEqual({ amount: 1111.11, currencyCode: 'USD' });
  });

  test('an absent amount defaults to zero', () => {
    expect(extractAmountData({}, 2)).toEqual({ amount: 0, currencyCode: null });
  });

  test('an unparsable amount throws like Python float()', () => {
    expect(() => extractAmountData({ amount: '' }, 2)).toThrow();
    expect(() => extractAmountData({ amount: 'abc' }, 2)).toThrow();
  });
});

describe('_get_specific_rendering_values (payment_transaction.py:40-69)', () => {
  const input = {
    amount: 1111.11,
    currency: { name: 'EUR', decimals: 2 },
    accessCode: 'dummy',
    merchantIdentifier: '123456abc',
    reference: 'S0001',
    partnerLang: 'en_US',
    customerEmail: 'norbert.buyer@example.com',
    paymentMethodCode: 'visa',
    returnUrl: 'http://127.0.0.1:8069/payment/aps/return',
    isLive: false,
    shaRequest: 'dummy',
  };

  test('the url parameters keep Odoo insertion order', () => {
    // test_payment_transaction.py::test_no_input_missing_from_redirect_form
    expect(Object.keys(buildRedirectParams(input).urlParams)).toEqual([
      'command',
      'access_code',
      'merchant_identifier',
      'merchant_reference',
      'amount',
      'currency',
      'language',
      'customer_email',
      'payment_option',
      'return_url',
      'signature',
    ]);
  });

  test('the values are the transaction fields', () => {
    // test_payment_transaction.py::test_no_item_missing_from_rendering_values
    // with a fixed reference; the signature is the sha256 checked below.
    const { apiUrl, urlParams } = buildRedirectParams(input);
    expect(apiUrl).toBe('https://sbcheckout.payfort.com/FortAPI/paymentPage');
    expect(urlParams).toMatchObject({
      command: 'PURCHASE',
      access_code: 'dummy',
      merchant_identifier: '123456abc',
      merchant_reference: 'S0001',
      amount: '111111',
      currency: 'EUR',
      language: 'en',
      customer_email: 'norbert.buyer@example.com',
      payment_option: 'VISA',
      return_url: 'http://127.0.0.1:8069/payment/aps/return',
    });
  });

  test('the signature is computed over the unsigned parameters with the request phrase', () => {
    // Recomputed with Python hashlib over the same sorted k=v string.
    expect(buildRedirectParams(input).urlParams.signature).toBe(
      '128fc304329dcce146e323a1177676add8da107f0f27dbd7fa94d4a9b715c8fc',
    );
  });

  test('a live provider uses the live api url', () => {
    expect(buildRedirectParams({ ...input, isLive: true }).apiUrl).toBe(
      'https://checkout.payfort.com/FortAPI/paymentPage',
    );
  });
});

describe('languageCode (payment_transaction.py:61)', () => {
  test('keeps the first two characters', () => {
    expect(languageCode('en_US')).toBe('en');
    expect(languageCode('fr')).toBe('fr');
    expect(languageCode('')).toBe('');
  });
});
