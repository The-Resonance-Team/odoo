import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  LIVE_API_URL,
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_NAME,
  STATUS_CODES_MAPPING,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
  generateDigitalSign,
  getApiUrl,
  getDefaultPaymentMethodCodes,
  getSupportedCurrencies,
} from '../index';

describe('payment_buckaroo constants', () => {
  test('the provider code and label are Buckaroo', () => {
    expect(PROVIDER_CODE).toBe('buckaroo');
    expect(PROVIDER_NAME).toBe('Buckaroo');
  });

  test('the default primary payment method is card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('the eight supported currencies are the Odoo list', () => {
    expect([...SUPPORTED_CURRENCIES]).toEqual([
      'EUR',
      'GBP',
      'PLN',
      'DKK',
      'NOK',
      'SEK',
      'CHF',
      'USD',
    ]);
  });

  test('the payment method and status mappings keep their Odoo entries', () => {
    expect(PAYMENT_METHODS_MAPPING.card).toBe('mastercard');
    expect(PAYMENT_METHODS_MAPPING.ideal).toBe('ideal');
    expect(PAYMENT_METHODS_MAPPING.wero).toBe('Wero');
    expect(Object.keys(PAYMENT_METHODS_MAPPING)).toHaveLength(23);
    expect(STATUS_CODES_MAPPING.pending).toEqual([790, 791, 792, 793]);
    expect(STATUS_CODES_MAPPING.done).toEqual([190]);
    expect(STATUS_CODES_MAPPING.cancel).toEqual([890, 891]);
    expect(STATUS_CODES_MAPPING.refused).toEqual([690]);
    expect(STATUS_CODES_MAPPING.error).toEqual([490, 491, 492]);
  });
});

describe('getSupportedCurrencies', () => {
  test('keeps only the currencies Buckaroo supports', () => {
    expect(getSupportedCurrencies('buckaroo', ['EUR', 'JPY', 'USD', 'GBP'])).toEqual([
      'EUR',
      'USD',
      'GBP',
    ]);
  });

  test('returns null for another provider so the caller keeps super()', () => {
    expect(getSupportedCurrencies('stripe', ['EUR'])).toBeNull();
  });
});

describe('getDefaultPaymentMethodCodes', () => {
  test('returns the card code for Buckaroo', () => {
    expect(getDefaultPaymentMethodCodes('buckaroo')).toEqual(['card']);
  });

  test('returns null for another provider so the caller keeps super()', () => {
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('getApiUrl', () => {
  test('uses the live checkout URL in production', () => {
    expect(getApiUrl(true)).toBe(LIVE_API_URL);
    expect(getApiUrl(true)).toBe('https://checkout.buckaroo.nl/html/');
  });

  test('uses the test checkout URL otherwise', () => {
    expect(getApiUrl(false)).toBe(TEST_API_URL);
    expect(getApiUrl(false)).toBe('https://testcheckout.buckaroo.nl/html/');
  });
});

describe('generateDigitalSign', () => {
  test('sorts by the lower-cased key (Odoo test_signature_is_computed_based_on_lower_case_data_keys)', () => {
    const signature = generateDigitalSign(
      { brq_a: '1', brq_b: '2', brq_c_first: '3', brq_csecond: '4', brq_D: '5' },
      'test_key_123',
      false,
    );
    expect(signature).toBe('937cca8f486b75e93df1e9811a5ebf43357fc3f2');
  });

  test('signs incoming data after URL decoding and without brq_signature (Odoo test_compute_signature_returns_correct_signature)', () => {
    const signature = generateDigitalSign(
      {
        brq_transactions: '0123456789ABCDEF0123456789ABCDEF',
        brq_transaction_method: 'paypal',
        brq_statuscode: '190',
        brq_statusmessage: 'Transaction successfully processed',
        brq_invoicenumber: 'Test Transaction',
        brq_amount: '1111.11',
        brq_currency: 'EUR',
        brq_timestamp: '2022-01-01 12:00:00',
        brq_transaction_type: 'V010',
        brq_signature: 'fa3444e135c366a1d2660adb406fb47efdc28130',
      },
      'test_key_123',
      true,
    );
    expect(signature).toBe('fa3444e135c366a1d2660adb406fb47efdc28130');
  });

  test('only signs add_, brq_ and cust_ keys, case-insensitively', () => {
    const signature = generateDigitalSign(
      { Brq_b: '2', add_a: '1', CUST_c: '3', other: 'x', brq_signature: 's' },
      'k',
      false,
    );
    expect(signature).toBe('f05d972b72247bcb15cdf26ebfc285c245ab34c8');
  });

  test('decodes + and percent escapes for incoming values', () => {
    const signature = generateDigitalSign(
      { brq_x: 'a+b%20c', brq_signature: 'ignored' },
      'k',
      true,
    );
    expect(signature).toBe('40300d137359731101b629e6dbceab375c64156e');
  });

  test('renders falsy values as an empty string after the equals sign', () => {
    expect(generateDigitalSign({ brq_x: null, brq_y: '' }, 'k', false)).toBe(
      generateDigitalSign({ brq_x: '', brq_y: '' }, 'k', false),
    );
  });

  test('renders an integral amount as a Python float', () => {
    expect(generateDigitalSign({ brq_x: 100 }, 'k', false)).toBe(
      'b6c3a04106c7a6c50564bc5262346bf7c21f5f92',
    );
  });
});
