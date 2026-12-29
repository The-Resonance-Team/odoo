import { describe, expect, test } from 'bun:test';

import {
  ACCESS_TOKEN_ERROR,
  buildRequestAuth,
  buildRequestHeaders,
  buildWebhookPayload,
  DEFAULT_PAYMENT_METHOD_CODES,
  filterSupportedCurrencies,
  getAccessTokenValues,
  getApiUrl,
  getCredentialsError,
  getDefaultPaymentMethodCodes,
  getFeatureSupportFields,
  getInlineFormValues,
  getMerchantIntegrationEndpoint,
  getOnboardingAction,
  getOnboardingStatusError,
  getOnboardingStatusValues,
  getOauthClientId,
  getOauthPartnerId,
  getResetCredentialsAction,
  getResetValues,
  getWebhookEvents,
  hasVaultingCapability,
  isAccessTokenExpired,
  MISSING_ACCOUNT_ID_ERROR,
  OAUTH_ODOO_CLIENT_ID,
  OAUTH_ODOO_PARTNER_ID,
  OAUTH_ODOO_TEST_CLIENT_ID,
  OAUTH_ODOO_TEST_PARTNER_ID,
  parseResponseError,
  PAYPAL_CREDENTIALS_ERROR,
  VAULTING_CAPABILITY,
} from '@odoo/addon-payment-paypal';

describe('payment.provider pure decisions', () => {
  test('supported currencies only filter the PayPal provider', () => {
    expect(filterSupportedCurrencies('paypal', ['EUR', 'CNY', 'USD'])).toEqual(['EUR', 'USD']);
    expect(filterSupportedCurrencies('stripe', ['EUR', 'CNY'])).toEqual(['EUR', 'CNY']);
  });

  test('feature support enables tokenization for PayPal only', () => {
    expect(getFeatureSupportFields('paypal')).toEqual({ support_tokenization: true });
    expect(getFeatureSupportFields('stripe')).toEqual({});
  });

  test('published PayPal providers need the three credentials', () => {
    const base = {
      providerCode: 'paypal',
      isPublished: true,
      clientId: 'id',
      clientSecret: 'secret',
      accountId: 'account',
    };
    expect(getCredentialsError(base)).toBeNull();
    expect(getCredentialsError({ ...base, clientSecret: null })).toBe(PAYPAL_CREDENTIALS_ERROR);
    expect(getCredentialsError({ ...base, isPublished: false })).toBeNull();
    expect(getCredentialsError({ ...base, providerCode: 'stripe' })).toBeNull();
  });

  test('default payment method codes', () => {
    const fallback = new Set(['x']);
    expect(getDefaultPaymentMethodCodes('paypal', fallback)).toEqual(DEFAULT_PAYMENT_METHOD_CODES);
    expect(getDefaultPaymentMethodCodes('stripe', fallback)).toBe(fallback);
  });

  test('onboarding and reset actions', () => {
    expect(getOnboardingAction('stripe', 1)).toBeNull();
    expect(getOnboardingAction('paypal', 7)).toEqual({
      type: 'ir.actions.client',
      tag: 'paypal_onboarding_client_action',
      params: { provider_id: 7 },
    });
    expect(getResetCredentialsAction('stripe')).toBeNull();
    expect(getResetCredentialsAction('paypal')).toEqual({
      type: 'ir.actions.client',
      tag: 'reload',
    });
  });

  test('reset values are the credential fields only', () => {
    expect(getResetValues('stripe')).toBeNull();
    expect(getResetValues('paypal')).toEqual({
      paypal_email_account: null,
      paypal_account_id: null,
      paypal_client_id: null,
      paypal_client_secret: null,
      paypal_webhook_id: null,
      paypal_is_oauth_onboarded: false,
      paypal_seller_nonce: null,
      paypal_payments_receivable: false,
      paypal_email_confirmed: false,
      paypal_access_token: null,
      paypal_access_token_expiry: null,
    });
  });

  test('webhook payload joins the route and subscribes to every event', () => {
    expect(getWebhookEvents()).toHaveLength(8);
    expect(buildWebhookPayload('https://example.com')).toEqual({
      url: 'https://example.com/payment/paypal/webhook/',
      event_types: getWebhookEvents().map((name) => ({ name })),
    });
  });

  test('onboarding status reads capabilities and account fields', () => {
    expect(getOnboardingStatusError(null)).toBe(MISSING_ACCOUNT_ID_ERROR);
    expect(getOnboardingStatusError('acc')).toBeNull();
    expect(getMerchantIntegrationEndpoint('P1', 'acc')).toBe(
      '/v1/customer/partners/P1/merchant-integrations/acc',
    );
    expect(
      hasVaultingCapability([
        { name: VAULTING_CAPABILITY, status: 'INACTIVE' },
        { name: 'OTHER', status: 'ACTIVE' },
      ]),
    ).toBe(false);
    expect(hasVaultingCapability([{ name: VAULTING_CAPABILITY, status: 'ACTIVE' }])).toBe(true);
    expect(
      getOnboardingStatusValues({
        primary_email: 'merchant@example.com',
        payments_receivable: true,
        primary_email_confirmed: false,
        capabilities: [{ name: VAULTING_CAPABILITY, status: 'ACTIVE' }],
      }),
    ).toEqual({
      paypal_email_account: 'merchant@example.com',
      paypal_payments_receivable: true,
      paypal_email_confirmed: false,
      allow_tokenization: true,
    });
    expect(getOnboardingStatusValues({})).toEqual({
      paypal_email_account: null,
      paypal_payments_receivable: null,
      paypal_email_confirmed: null,
      allow_tokenization: false,
    });
  });

  test('inline form values are a JSON string with Odoo key order', () => {
    expect(
      getInlineFormValues({
        providerId: 7,
        clientId: 'cid',
        currencyName: 'EUR',
        partnerCountryCode: 'US',
      }),
    ).toBe('{"provider_id":7,"client_id":"cid","currency_code":"EUR","country_code":"US"}');
  });
});

describe('request helpers', () => {
  test('API and OAuth URLs depend on the live flag', () => {
    expect(getApiUrl(true)).toBe('https://api-m.paypal.com');
    expect(getApiUrl(false)).toBe('https://api-m.sandbox.paypal.com');
    expect(getOauthPartnerId(true)).toBe(OAUTH_ODOO_PARTNER_ID);
    expect(getOauthPartnerId(false)).toBe(OAUTH_ODOO_TEST_PARTNER_ID);
    expect(getOauthClientId(true)).toBe(OAUTH_ODOO_CLIENT_ID);
    expect(getOauthClientId(false)).toBe(OAUTH_ODOO_TEST_CLIENT_ID);
  });

  test('standard headers carry the attribution id and bearer token', () => {
    expect(buildRequestHeaders({ accessToken: 'tok' })).toEqual({
      'PayPal-Partner-Attribution-Id': 'ODOO_SP_DIRECT',
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok',
    });
  });

  test('onboarding headers switch to form encoding and their own auth', () => {
    expect(buildRequestHeaders({ paypalOnboardingSharedId: 'shared' })).toEqual({
      'PayPal-Partner-Attribution-Id': 'ODOO_SP_DIRECT',
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    expect(
      buildRequestHeaders({
        paypalOnboardingAccessToken: 'oauth',
        paypalOnboardingSharedId: 'shared',
      }),
    ).toMatchObject({
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Bearer oauth',
    });
  });

  test('refresh requests have no bearer token; idempotency adds a header', () => {
    expect(buildRequestHeaders({ isRefreshTokenRequest: true, accessToken: 'tok' })).toEqual({
      'PayPal-Partner-Attribution-Id': 'ODOO_SP_DIRECT',
      'Content-Type': 'application/json',
    });
    expect(
      buildRequestHeaders({ accessToken: 'tok', idempotencyKey: 'key' })['PayPal-Request-Id'],
    ).toBe('key');
    expect(() => buildRequestHeaders({})).toThrow();
  });

  test('access tokens expire five minutes early', () => {
    const now = new Date('2026-01-01T12:00:00Z');
    expect(isAccessTokenExpired(now, null)).toBe(true);
    expect(isAccessTokenExpired(now, new Date('2026-01-01T12:05:00Z'))).toBe(false);
    expect(isAccessTokenExpired(now, new Date('2026-01-01T12:04:59Z'))).toBe(true);
    expect(isAccessTokenExpired(now, new Date('2026-01-01T13:00:00Z'))).toBe(false);
  });

  test('new access token values', () => {
    const now = new Date('2026-01-01T12:00:00Z');
    expect(getAccessTokenValues({ access_token: 'abc', expires_in: 3600 }, now)).toEqual({
      paypal_access_token: 'abc',
      paypal_access_token_expiry: new Date('2026-01-01T13:00:00Z'),
    });
    expect(() => getAccessTokenValues({ access_token: null, expires_in: 60 }, now)).toThrow(
      ACCESS_TOKEN_ERROR,
    );
  });

  test('response errors join the details, then fall back to the message', () => {
    expect(
      parseResponseError({
        details: [{ description: 'A' }, { description: null }, { description: 'B' }],
        message: 'M',
      }),
    ).toBe('A\nB');
    expect(parseResponseError({ details: [], message: 'M' })).toBe('M');
    expect(parseResponseError({})).toBe('');
  });

  test('request auth is only set for refresh and onboarding calls', () => {
    const base = { providerCode: 'paypal', clientId: 'cid', clientSecret: 'secret' };
    expect(buildRequestAuth({ ...base, providerCode: 'stripe' })).toBeNull();
    expect(buildRequestAuth(base)).toBeNull();
    expect(buildRequestAuth({ ...base, isRefreshTokenRequest: true })).toEqual(['cid', 'secret']);
    expect(buildRequestAuth({ ...base, paypalOnboardingSharedId: 'shared' })).toEqual([
      'shared',
      '',
    ]);
  });
});
