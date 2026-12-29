import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  FULL_NAME_METHODS,
  INTEGER_METHODS,
  LIVE_API_URL,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE_SELECTION,
  PROVIDER_CREDENTIAL_FIELDS,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
  filterSupportedCurrencies,
  getApiUrl,
  getDefaultPaymentMethodCodes,
} from '@odoo/addon-payment-nuvei';

describe('const.py data (const.py:4-43)', () => {
  test('supported currencies are the Nuvei ISO 4217 list', () => {
    expect(SUPPORTED_CURRENCIES).toEqual([
      'ARS',
      'BRL',
      'CAD',
      'CLP',
      'COP',
      'MXN',
      'PEN',
      'USD',
      'UYU',
    ]);
  });

  test('default, integer and full-name method codes', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
    expect(INTEGER_METHODS).toEqual(['webpay']);
    expect(FULL_NAME_METHODS).toEqual(['boleto']);
  });

  test('payment method mapping', () => {
    expect(PAYMENT_METHODS_MAPPING.card).toBe('cc_card');
    expect(PAYMENT_METHODS_MAPPING.oxxopay).toBe('apmgw_OXXO_PAY');
    expect(Object.keys(PAYMENT_METHODS_MAPPING)).toHaveLength(9);
  });

  test('status mapping', () => {
    expect(PAYMENT_STATUS_MAPPING.pending).toEqual(['pending']);
    expect(PAYMENT_STATUS_MAPPING.done).toEqual(['approved', 'ok']);
    expect(PAYMENT_STATUS_MAPPING.error).toEqual(['declined', 'error', 'fail']);
  });
});

describe('_get_supported_currencies (payment_provider.py:38-46)', () => {
  test('keeps only Nuvei currencies, preserving their order', () => {
    expect(filterSupportedCurrencies('nuvei', ['USD', 'AFN', 'EUR', 'BRL'])).toEqual([
      'USD',
      'BRL',
    ]);
  });

  test('AFN is not supported, the Odoo test_not_available_for_unsupported_currencies case', () => {
    expect(filterSupportedCurrencies('nuvei', ['AFN'])).toEqual([]);
  });

  test('another provider keeps the whole list', () => {
    const currencies = ['USD', 'AFN'];
    expect(filterSupportedCurrencies('other', currencies)).toEqual(currencies);
    expect(filterSupportedCurrencies('other', currencies)).not.toBe(currencies);
  });
});

describe('_get_default_payment_method_codes (payment_provider.py:49-55)', () => {
  test('Nuvei enables card only', () => {
    expect([...getDefaultPaymentMethodCodes('nuvei', new Set(['dummy']))]).toEqual(['card']);
  });

  test('another provider keeps the fallback set', () => {
    const fallback = new Set(['dummy']);
    expect(getDefaultPaymentMethodCodes('other', fallback)).toBe(fallback);
  });
});

describe('_nuvei_get_api_url (payment_provider.py:58-61)', () => {
  test('live and test endpoints', () => {
    expect(getApiUrl(false)).toBe(TEST_API_URL);
    expect(getApiUrl(true)).toBe(LIVE_API_URL);
    expect(TEST_API_URL).toBe('https://ppp-test.safecharge.com/ppp/purchase.do');
    expect(LIVE_API_URL).toBe('https://secure.safecharge.com/ppp/purchase.do');
  });
});

describe('payment.provider fields (payment_provider.py:16-35)', () => {
  test('the code selection entry and its ondelete behavior', () => {
    expect(PROVIDER_CODE_SELECTION).toEqual({
      value: 'nuvei',
      label: 'Nuvei',
      ondelete: 'set default',
    });
  });

  test('credential fields keep their names, strings, required_if_provider and copy', () => {
    expect(PROVIDER_CREDENTIAL_FIELDS.map((field) => field.name)).toEqual([
      'nuvei_merchant_identifier',
      'nuvei_site_identifier',
      'nuvei_secret_key',
    ]);
    for (const field of PROVIDER_CREDENTIAL_FIELDS) {
      expect(field.requiredIfProvider).toBe('nuvei');
      expect(field.copy).toBe(false);
    }
    expect(PROVIDER_CREDENTIAL_FIELDS[2].groups).toBe('base.group_system');
    expect(PROVIDER_CREDENTIAL_FIELDS[0].string).toBe('Nuvei Merchant Identifier');
    expect(PROVIDER_CREDENTIAL_FIELDS[1].help).toBe(
      'The site identifier code associated with the merchant account.',
    );
  });
});
