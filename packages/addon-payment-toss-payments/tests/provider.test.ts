import { describe, expect, test } from 'bun:test';

import {
  TOSS_API_BASE_URL,
  buildRequestAuth,
  buildRequestHeaders,
  buildRequestUrl,
  checkAvailableCurrencies,
  getDefaultPaymentMethodCodes,
  getInlineFormValues,
  getSupportedCurrencyNames,
  getTossPaymentMethodCode,
  getWebhookUrl,
  parseResponseError,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_toss_payments/models/payment_provider.py.

describe('getSupportedCurrencyNames', () => {
  test('Toss Payments keeps only KRW from the super result', () => {
    // _get_supported_currencies (:39-46) filters on the currency name.
    expect(getSupportedCurrencyNames('toss_payments', ['EUR', 'KRW', 'USD'])).toEqual(['KRW']);
  });

  test('another provider keeps every currency', () => {
    expect(getSupportedCurrencyNames('stripe', ['EUR', 'KRW'])).toEqual(['EUR', 'KRW']);
  });

  test('no KRW leaves no supported currency', () => {
    expect(getSupportedCurrencyNames('toss_payments', ['EUR', 'USD'])).toEqual([]);
  });
});

describe('getWebhookUrl', () => {
  test('the webhook route is joined to the base URL', () => {
    // _compute_toss_payments_webhook_url (:48-49).
    expect(getWebhookUrl('https://example.com')).toBe(
      'https://example.com/payment/toss-payments/webhook',
    );
  });

  test('a base path is kept', () => {
    expect(getWebhookUrl('https://example.com/odoo')).toBe(
      'https://example.com/odoo/payment/toss-payments/webhook',
    );
  });

  test('a trailing slash is normalized', () => {
    expect(getWebhookUrl('https://example.com/')).toBe(
      'https://example.com/payment/toss-payments/webhook',
    );
  });
});

describe('checkAvailableCurrencies', () => {
  test('exactly KRW passes', () => {
    // _check_available_currency_ids_only_contains_supported_currencies (:53-57).
    expect(checkAvailableCurrencies([7], 7)).toBeNull();
  });

  test('another currency fails', () => {
    expect(checkAvailableCurrencies([8], 7)).toBe('Currencies other than KRW are not supported.');
  });

  test('KRW plus another currency fails', () => {
    expect(checkAvailableCurrencies([7, 8], 7)).toBe(
      'Currencies other than KRW are not supported.',
    );
  });

  test('no currency fails', () => {
    expect(checkAvailableCurrencies([], 7)).toBe('Currencies other than KRW are not supported.');
  });
});

describe('getDefaultPaymentMethodCodes', () => {
  test('Toss Payments activates card by default', () => {
    // _get_default_payment_method_codes (:61-66).
    expect(getDefaultPaymentMethodCodes('toss_payments', new Set(['other']))).toEqual(
      new Set(['card']),
    );
  });

  test('another provider keeps the super result', () => {
    expect(getDefaultPaymentMethodCodes('stripe', new Set(['other']))).toEqual(new Set(['other']));
  });
});

describe('getTossPaymentMethodCode', () => {
  test('known codes are mapped', () => {
    expect(getTossPaymentMethodCode('card')).toBe('CARD');
    expect(getTossPaymentMethodCode('bank_transfer')).toBe('TRANSFER');
    expect(getTossPaymentMethodCode('mobile')).toBe('MOBILE_PHONE');
  });

  test('an unknown code is returned unchanged', () => {
    // PAYMENT_METHODS_MAPPING.get(pm_code, pm_code) (const.py:19).
    expect(getTossPaymentMethodCode('amex')).toBe('amex');
  });
});

describe('getInlineFormValues', () => {
  test('the client key and the Toss method code are returned', () => {
    // _toss_payments_get_inline_form_values (:70-85).
    expect(getInlineFormValues('mock-client-key', 'card')).toEqual({
      client_key: 'mock-client-key',
      toss_payments_pm_code: 'CARD',
    });
  });

  test('an unknown method code is kept as is', () => {
    expect(getInlineFormValues('key', 'virtual_account')).toEqual({
      client_key: 'key',
      toss_payments_pm_code: 'virtual_account',
    });
  });

  test('a missing client key stays null', () => {
    expect(getInlineFormValues(null, 'mobile').client_key).toBeNull();
  });
});

describe('buildRequestUrl', () => {
  test('the endpoint is joined to the Toss Payments API host', () => {
    // _build_request_url (:89-94).
    expect(TOSS_API_BASE_URL).toBe('https://api.tosspayments.com/');
    expect(buildRequestUrl('/v1/payments/confirm')).toBe(
      'https://api.tosspayments.com/v1/payments/confirm',
    );
    expect(buildRequestUrl('v1/payments/confirm')).toBe(
      'https://api.tosspayments.com/v1/payments/confirm',
    );
  });

  test('a reference endpoint is kept whole', () => {
    expect(buildRequestUrl('/v1/payments/orders/tx-1')).toBe(
      'https://api.tosspayments.com/v1/payments/orders/tx-1',
    );
  });
});

describe('buildRequestHeaders', () => {
  test('a POST request carries the idempotency key', () => {
    // _build_request_headers (:96-103).
    expect(buildRequestHeaders('POST', { orderId: 'tx-1', paymentKey: 'pk' })).toEqual({
      'Idempotency-Key': 'tx-1:pk',
    });
  });

  test('another method has no headers', () => {
    expect(buildRequestHeaders('GET', { orderId: 'tx-1', paymentKey: 'pk' })).toEqual({});
  });

  test('missing payload values are interpolated like Python', () => {
    expect(buildRequestHeaders('POST', {})).toEqual({ 'Idempotency-Key': 'None:None' });
  });
});

describe('buildRequestAuth', () => {
  test('the secret key is the username with an empty password', () => {
    // _build_request_auth (:105-109).
    expect(buildRequestAuth('mock-secret-key')).toEqual(['mock-secret-key', '']);
  });
});

describe('parseResponseError', () => {
  test('the message is followed by the code', () => {
    // _parse_response_error (:111-116).
    expect(parseResponseError({ message: 'Invalid request', code: 'INVALID_REQUEST' })).toBe(
      'Invalid request (INVALID_REQUEST)',
    );
  });
});
