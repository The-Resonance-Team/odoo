import { describe, expect, test } from 'bun:test';

import {
  AUTHORIZE_PROVIDER_CODE,
  AUTHORIZE_VALIDATION_AMOUNT,
  PaymentAuthorizeError,
  REST_API_BASE_URLS,
  authenticationErrorMessage,
  buildWebhookPayload,
  checkSingleCurrency,
  defaultPaymentMethodCodes,
  featureSupportFields,
  inlineFormValuesJson,
  joinWebhookUrl,
  merchantDetailsErrorMessage,
  merchantDetailsValues,
  planMerchantDetailsUpdate,
  restApiBaseUrl,
  restRequestAuth,
  validationAmount,
  webhookIdFromResponse,
  webhookName,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/models/payment_provider.py

describe('checkSingleCurrency', () => {
  test('zero or one currency is accepted', () => {
    expect(() => checkSingleCurrency([])).not.toThrow();
    expect(() => checkSingleCurrency([1])).not.toThrow();
  });

  test('two currencies raise a typed error', () => {
    expect(() => checkSingleCurrency([1, 2])).toThrow(PaymentAuthorizeError);
    try {
      checkSingleCurrency([1, 2]);
    } catch (error) {
      expect((error as PaymentAuthorizeError).code).toBe('invalid-currency-count');
      expect((error as PaymentAuthorizeError).message).toBe(
        'Only one currency can be selected by Authorize.Net account.',
      );
    }
  });
});

describe('provider values', () => {
  test('feature support is full-only capture/refund plus tokenization', () => {
    expect(featureSupportFields(AUTHORIZE_PROVIDER_CODE)).toEqual({
      support_manual_capture: 'full_only',
      support_refund: 'full_only',
      support_tokenization: true,
    });
    expect(featureSupportFields('stripe')).toBeNull();
  });

  test('the default payment methods are the Authorize ones', () => {
    expect([...defaultPaymentMethodCodes(AUTHORIZE_PROVIDER_CODE, new Set(['card']))]).toEqual([
      'ach_direct_debit',
      'card',
    ]);
    expect([...defaultPaymentMethodCodes('stripe', new Set(['card']))]).toEqual(['card']);
  });

  test('the validation amount is one cent for Authorize', () => {
    expect(validationAmount(AUTHORIZE_PROVIDER_CODE, 1)).toBe(0.01);
    expect(validationAmount(AUTHORIZE_PROVIDER_CODE, 1)).toBe(AUTHORIZE_VALIDATION_AMOUNT);
    expect(validationAmount('stripe', 1)).toBe(1);
  });
});

describe('request configuration', () => {
  test('the inline form values serialize to JSON', () => {
    const json = inlineFormValuesJson({ isLive: true, loginId: 'login', clientKey: 'client' });
    expect(JSON.parse(json)).toEqual({ is_live: true, login_id: 'login', client_key: 'client' });
  });

  test('the REST base URL depends on the provider mode', () => {
    expect(restApiBaseUrl(true)).toBe('https://api.authorize.net');
    expect(restApiBaseUrl(false)).toBe('https://apitest.authorize.net');
    expect(restApiBaseUrl(false)).toBe(REST_API_BASE_URLS.test);
  });

  test('the REST auth is the login and transaction key pair', () => {
    expect(restRequestAuth('login', 'key')).toEqual(['login', 'key']);
  });
});

describe('joinWebhookUrl', () => {
  test('appends the route to a bare base URL', () => {
    expect(joinWebhookUrl('https://example.com')).toBe(
      'https://example.com/payment/authorize/webhook',
    );
  });

  test('normalizes trailing and repeated slashes', () => {
    expect(joinWebhookUrl('https://example.com/')).toBe(
      'https://example.com/payment/authorize/webhook',
    );
    expect(joinWebhookUrl('https://example.com/odoo/')).toBe(
      'https://example.com/odoo/payment/authorize/webhook',
    );
  });

  test('a relative base URL is refused', () => {
    expect(() => joinWebhookUrl('/odoo')).toThrow(PaymentAuthorizeError);
  });
});

describe('webhookName', () => {
  test('removes everything but letters, numbers and underscores', () => {
    expect(webhookName('My Company')).toBe('MyCompany');
    expect(webhookName('ACME & Co.')).toBe('ACMECo');
  });

  test('strips accents through NFKD normalization', () => {
    expect(webhookName('Café')).toBe('Cafe');
  });

  test('pads a short name to three characters', () => {
    expect(webhookName('A')).toBe('A__');
    expect(webhookName('')).toBe('___');
    expect(webhookName('***')).toBe('___');
  });
});

describe('webhookIdFromResponse', () => {
  test('reads the created webhook id', () => {
    expect(webhookIdFromResponse({ webhookId: 'a1b2' })).toBe('a1b2');
    expect(webhookIdFromResponse({})).toBeNull();
    expect(webhookIdFromResponse(null)).toBeNull();
  });
});

describe('buildWebhookPayload', () => {
  test('the payload carries the name, the url, the events and the active status', () => {
    const payload = buildWebhookPayload('My Company', 'https://example.com');
    expect(payload.name).toBe('MyCompany');
    expect(payload.url).toBe('https://example.com/payment/authorize/webhook');
    expect(payload.eventTypes).toEqual([
      'net.authorize.payment.authcapture.created',
      'net.authorize.payment.authorization.created',
      'net.authorize.payment.capture.created',
      'net.authorize.payment.priorAuthCapture.created',
      'net.authorize.payment.refund.created',
      'net.authorize.payment.void.created',
    ]);
    expect(payload.status).toBe('active');
  });
});

describe('merchant details', () => {
  test('the currencies are matched by name and the client key is kept', () => {
    expect(
      merchantDetailsValues({ currencies: ['USD', 'EUR', 'CHF'], publicClientKey: 'client' }, [
        'USD',
        'CHF',
      ]),
    ).toEqual({ currencyNames: ['USD', 'CHF'], clientKey: 'client' });
  });

  test('a missing response yields no values', () => {
    expect(merchantDetailsValues(null, ['USD'])).toEqual({ currencyNames: [], clientKey: null });
  });

  test('the error messages match the Odoo UserErrors', () => {
    expect(authenticationErrorMessage({ errMsg: 'bad login' })).toBe(
      'Failed to authenticate.\nbad login',
    );
    expect(authenticationErrorMessage({})).toBeNull();
    expect(merchantDetailsErrorMessage({ errMsg: 'no details' })).toBe(
      'Could not fetch merchant details:\nno details',
    );
  });

  test('the plan stops at the first error', () => {
    expect(
      planMerchantDetailsUpdate({
        authenticateResponse: { errMsg: 'bad login' },
        merchantDetailsResponse: { errMsg: 'no details' },
        availableCurrencyNames: ['USD'],
      }),
    ).toEqual({ error: 'Failed to authenticate.\nbad login', values: null });

    expect(
      planMerchantDetailsUpdate({
        authenticateResponse: {},
        merchantDetailsResponse: { errMsg: 'no details' },
        availableCurrencyNames: ['USD'],
      }),
    ).toEqual({ error: 'Could not fetch merchant details:\nno details', values: null });
  });

  test('a successful plan returns the values to write', () => {
    expect(
      planMerchantDetailsUpdate({
        authenticateResponse: {},
        merchantDetailsResponse: { currencies: ['USD'], publicClientKey: 'client' },
        availableCurrencyNames: ['USD', 'EUR'],
      }),
    ).toEqual({
      error: null,
      values: { currencyNames: ['USD'], clientKey: 'client' },
    });
  });
});
