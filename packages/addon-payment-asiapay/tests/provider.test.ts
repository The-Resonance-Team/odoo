import { describe, expect, test } from 'bun:test';

import {
  ASIAPAY_BRAND_SELECTION,
  ASIAPAY_PROVIDER_CODE,
  ASIAPAY_PROVIDER_DEFAULTS,
  ASIAPAY_REQUIRED_FIELDS,
  SECURE_HASH_FUNCTION_SELECTION,
  calculateSignature,
  getApiUrl,
  getCurrencyCode,
  getDefaultPaymentMethodCodes,
  getGenericPaymentMethodCode,
  isProviderAvailableForCurrency,
  validateAvailableCurrencies,
} from '@odoo/addon-payment-asiapay';

// Vectors from addons/payment_asiapay/tests/test_payment_provider.py
// (Odoo 20 @ 67611077d3ee): merchant id 123456789, amount 1111.11,
// reference 'Test Transaction', EUR, secret 'coincoin_motherducker', sha1.
const OUTGOING_DATA = {
  merchantId: '123456789',
  amount: 1111.11,
  orderRef: 'Test Transaction',
  currCode: '978',
  payType: 'N',
};
const INCOMING_DATA = {
  src: 'dummy',
  prc: 'dummy',
  successcode: '0',
  Ref: 'Test Transaction',
  PayRef: 'dummy',
  Cur: 'EUR',
  Amt: '1111.11',
  payerAuth: 'dummy',
};

describe('provider selections and defaults', () => {
  test('the brand selection and its default', () => {
    expect(ASIAPAY_BRAND_SELECTION).toEqual([
      ['paydollar', 'PayDollar'],
      ['pesopay', 'PesoPay'],
      ['siampay', 'SiamPay'],
      ['bimopay', 'BimoPay'],
    ]);
    expect(ASIAPAY_PROVIDER_DEFAULTS.asiapay_brand).toBe('paydollar');
    expect(ASIAPAY_PROVIDER_CODE).toBe('asiapay');
  });

  test('the secure hash selection and its default', () => {
    expect(SECURE_HASH_FUNCTION_SELECTION).toEqual([
      ['sha1', 'SHA1'],
      ['sha256', 'SHA256'],
      ['sha512', 'SHA512'],
    ]);
    expect(ASIAPAY_PROVIDER_DEFAULTS.asiapay_secure_hash_function).toBe('sha1');
  });

  test('the fields required for the AsiaPay provider', () => {
    expect(ASIAPAY_REQUIRED_FIELDS).toEqual([
      'asiapay_brand',
      'asiapay_merchant_id',
      'asiapay_secure_hash_secret',
      'asiapay_secure_hash_function',
    ]);
  });
});

describe('_asiapay_get_api_url (payment_provider.py:76-88)', () => {
  test('the environment follows is_live', () => {
    expect(getApiUrl('paydollar', true)).toBe(
      'https://www.paydollar.com/b2c2/eng/payment/payForm.jsp',
    );
    expect(getApiUrl('paydollar', false)).toBe(
      'https://test.paydollar.com/b2cDemo/eng/payment/payForm.jsp',
    );
    expect(getApiUrl('pesopay', false)).toBe(
      'https://test.pesopay.com/b2cDemo/eng/payment/payForm.jsp',
    );
  });

  test('an unknown brand falls back to paydollar', () => {
    expect(getApiUrl('unknown', true)).toBe(getApiUrl('paydollar', true));
  });

  test('bimopay has no test URL, so the test environment falls back', () => {
    expect(getApiUrl('bimopay', true)).toBe('https://www.bimopay.com/b2c2/eng/payment/payForm.jsp');
    expect(getApiUrl('bimopay', false)).toBe(getApiUrl('paydollar', false));
  });
});

describe('_asiapay_calculate_signature (payment_provider.py:90-106)', () => {
  test('the outgoing signature matches the Odoo test vector', () => {
    expect(
      calculateSignature({
        data: OUTGOING_DATA,
        incoming: false,
        secret: 'coincoin_motherducker',
        hashFunction: 'sha1',
      }),
    ).toBe('41667af8f428b5a55f44e14e5ab942f57da1ea31');
  });

  test('the incoming signature matches the Odoo test vector', () => {
    expect(
      calculateSignature({
        data: INCOMING_DATA,
        incoming: true,
        secret: 'coincoin_motherducker',
        hashFunction: 'sha1',
      }),
    ).toBe('3e5bf55d9a23969130a6686db7aa4f0230956d0a');
  });

  test('sha256 and sha512 hash the same signing string', () => {
    // Independently computed from the signing strings above.
    expect(
      calculateSignature({
        data: OUTGOING_DATA,
        secret: 'coincoin_motherducker',
        hashFunction: 'sha256',
      }),
    ).toBe('03b3bfd4a78f5d3852352ced6d9ca6600986e1366c6702c9f385d7b9ac68378b');
    expect(
      calculateSignature({
        data: INCOMING_DATA,
        incoming: true,
        secret: 'coincoin_motherducker',
        hashFunction: 'sha512',
      }),
    ).toBe(
      '9c13f7b748e6ef032dc9dfc3563371fa42e51b2a683d3dd248e2bc045dafc687041ab5da96bca2d5130b829b06e156b8b4af8c1393076f5d56bc68e72104bf18',
    );
  });

  test('values are stringified like Python str', () => {
    expect(
      calculateSignature({
        data: {
          merchantId: null,
          orderRef: true,
          currCode: 978,
          amount: false,
          payType: 'N',
        },
        secret: 'secret',
        hashFunction: 'sha1',
      }),
    ).toBe('b6bbbba4ec2776224788e45e29e10e2582b7c690');
  });

  test('a missing signature key raises like the Python KeyError', () => {
    const incomplete: Record<string, unknown> = { ...OUTGOING_DATA };
    delete incomplete.payType;
    expect(() =>
      calculateSignature({
        data: incomplete,
        secret: 'secret',
        hashFunction: 'sha1',
      }),
    ).toThrow('missing signature key: payType');
  });
});

describe('_limit_available_currency_ids (payment_provider.py:52-70)', () => {
  test('a single supported currency is accepted', () => {
    expect(validateAvailableCurrencies(['EUR'])).toEqual({ ok: true });
    expect(validateAvailableCurrencies([])).toEqual({ ok: true });
  });

  test('more than one currency is refused first', () => {
    expect(validateAvailableCurrencies(['EUR', 'AFN'])).toEqual({
      ok: false,
      reason: 'multiple-currencies',
      message: 'Only one currency can be selected by AsiaPay account.',
    });
  });

  test("an unsupported currency is refused with Odoo's message", () => {
    expect(validateAvailableCurrencies(['AFN'])).toEqual({
      ok: false,
      reason: 'unsupported-currencies',
      currencies: ['AFN'],
      message: 'AsiaPay does not support the following currencies: AFN.',
    });
  });
});

describe('provider availability for a currency', () => {
  test('an empty list allows every currency', () => {
    expect(isProviderAvailableForCurrency([], 'AFN')).toBe(true);
  });

  test('a non-empty list must contain the payment currency', () => {
    // test_not_available_for_unsupported_currencies: AFN is not the EUR the
    // provider has.
    expect(isProviderAvailableForCurrency(['EUR'], 'AFN')).toBe(false);
    expect(isProviderAvailableForCurrency(['EUR'], 'EUR')).toBe(true);
  });
});

describe('_get_default_payment_method_codes (payment_provider.py:72-79)', () => {
  test('AsiaPay defaults to card and other providers delegate', () => {
    expect(getDefaultPaymentMethodCodes('asiapay')).toEqual(['card']);
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('currency and payment method code mappings', () => {
  test('a supported currency maps to its AsiaPay code', () => {
    expect(getCurrencyCode('EUR')).toBe('978');
    expect(getCurrencyCode('VND')).toBe('704');
  });

  test('an unsupported currency raises like the Python KeyError', () => {
    expect(() => getCurrencyCode('AFN')).toThrow('unsupported AsiaPay currency: AFN');
  });

  test('a provider-specific method code maps back to the generic one', () => {
    expect(getGenericPaymentMethodCode('CC')).toBe('card');
    expect(getGenericPaymentMethodCode('ALIPAY')).toBe('alipay');
    expect(getGenericPaymentMethodCode('UNKNOWN')).toBe('UNKNOWN');
  });

  test('duplicated AsiaPay codes resolve to the last generic key', () => {
    // Python's dict comprehension keeps the last insertion: paymaya, zippay, tmb.
    expect(getGenericPaymentMethodCode('PayMaya')).toBe('paymaya');
    expect(getGenericPaymentMethodCode('ZIPPAY')).toBe('zippay');
    expect(getGenericPaymentMethodCode('TMB')).toBe('tmb');
  });
});
