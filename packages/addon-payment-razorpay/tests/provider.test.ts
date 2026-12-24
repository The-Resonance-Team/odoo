import { describe, expect, test } from 'bun:test';

import {
  HANDLED_WEBHOOK_EVENTS,
  OAUTH_RETURN_URL,
  authorizationUrl,
  checkCredentials,
  credentialsErrorMessage,
  getDefaultPaymentMethodCodes,
  getResetValues,
  getValidationAmount,
  isOauthSupported,
  isSupportedCurrency,
  onboardingPlan,
  razorpayFeatureSupport,
  refreshAccessTokenValues,
  webhookPayload,
  webhookSecretFromUuid,
} from '@odoo/addon-payment-razorpay';

// payment_provider.py (Odoo 20 @ 67611077d3ee) and the addon's provider tests.
describe('payment.provider extensions', () => {
  test('feature support is full-only manual capture, partial refund, tokenization', () => {
    expect(razorpayFeatureSupport()).toEqual({
      support_manual_capture: 'full_only',
      support_refund: 'partial',
      support_tokenization: true,
    });
  });

  test('supported currencies come from const.py', () => {
    expect(isSupportedCurrency('INR')).toBe(true);
    expect(isSupportedCurrency('EUR')).toBe(true);
    // test_not_available_for_unsupported_currencies uses base.AFN.
    expect(isSupportedCurrency('AFN')).toBe(false);
  });

  test('OAuth support follows the company country code', () => {
    expect(isOauthSupported('IN')).toBe(true);
    expect(isOauthSupported('BE')).toBe(false);
    expect(isOauthSupported(null)).toBe(false);
  });

  test('live providers need credentials (the two Odoo provider tests)', () => {
    const base = {
      isRazorpay: true,
      isLive: true,
      accountId: null,
      keyId: 'rzp_123',
      keySecret: 'Y63AyP9eL91',
      oauthSupported: false,
    };
    // test_allow_setting_live_if_credentials_are_set
    expect(checkCredentials(base)).toBeNull();
    // test_prevent_setting_live_if_credentials_are_not_set
    expect(checkCredentials({ ...base, keyId: null, keySecret: null })).toBe('credentialsRequired');
    expect(checkCredentials({ ...base, keyId: null, keySecret: null, oauthSupported: true })).toBe(
      'oauthRequired',
    );
    expect(checkCredentials({ ...base, keyId: null, accountId: 'acc_1' })).toBeNull();
    expect(checkCredentials({ ...base, isLive: false, keyId: null })).toBeNull();
    expect(checkCredentials({ ...base, isRazorpay: false, keyId: null })).toBeNull();
  });

  test('the credentials messages are the Odoo ValidationError texts', () => {
    expect(credentialsErrorMessage('oauthRequired')).toBe(
      "Razorpay credentials are missing. Please set the state back to 'Disabled' and click the " +
        '"Connect" button to set up your account.',
    );
    expect(credentialsErrorMessage('credentialsRequired')).toBe(
      'Razorpay credentials are missing. Please fill them to set up your account.',
    );
  });

  test('the default payment method is card', () => {
    expect(getDefaultPaymentMethodCodes()).toEqual(new Set(['card']));
  });

  test('onboarding redirects to the OAuth proxy when the currency is supported', () => {
    const plan = onboardingPlan({
      isRazorpay: true,
      companyCurrencyName: 'INR',
      baseUrl: 'https://example.com',
      providerId: 42,
      csrfToken: 'tok en',
    });
    expect(plan).toEqual({
      kind: 'actUrl',
      url:
        'https://razorpay.api.odoo.com/api/razorpay/1/authorize?' +
        'return_url=https%3A%2F%2Fexample.com%2Fpayment%2Frazorpay%2Foauth%2Freturn' +
        '&provider_id=42&csrf_token=tok+en',
      target: 'self',
    });
    expect(OAUTH_RETURN_URL).toBe('/payment/razorpay/oauth/return');
  });

  test('onboarding warns for an unsupported company currency', () => {
    const plan = onboardingPlan({
      isRazorpay: true,
      companyCurrencyName: 'AFN',
      baseUrl: 'https://example.com',
      providerId: 42,
      csrfToken: 'x',
    });
    expect(plan).toEqual({
      kind: 'redirectWarning',
      message: 'Razorpay is not available in your country; please use another payment provider.',
      actionXmlId: 'payment.action_payment_provider',
      buttonText: 'Other Payment Providers',
    });
  });

  test('another provider delegates onboarding', () => {
    expect(
      onboardingPlan({
        isRazorpay: false,
        companyCurrencyName: 'AFN',
        baseUrl: 'https://example.com',
        providerId: 1,
        csrfToken: 'x',
      }),
    ).toEqual({ kind: 'delegate' });
  });

  test('authorizationUrl builds the proxy URL', () => {
    expect(
      authorizationUrl({ baseUrl: 'https://example.com', providerId: 7, csrfToken: 'abc' }),
    ).toBe(
      'https://razorpay.api.odoo.com/api/razorpay/1/authorize?' +
        'return_url=https%3A%2F%2Fexample.com%2Fpayment%2Frazorpay%2Foauth%2Freturn' +
        '&provider_id=7&csrf_token=abc',
    );
  });

  test('the reset values clear every OAuth credential', () => {
    expect(getResetValues()).toEqual({
      razorpay_account_id: null,
      razorpay_public_token: null,
      razorpay_refresh_token: null,
      razorpay_access_token: null,
      razorpay_access_token_expiry: null,
      razorpay_webhook_secret: null,
    });
  });

  test('the webhook secret is uuid4().hex', () => {
    expect(webhookSecretFromUuid('123e4567-e89b-12d3-a456-426614174000')).toBe(
      '123e4567e89b12d3a456426614174000',
    );
  });

  test('the webhook payload', () => {
    expect(
      webhookPayload({
        baseUrl: 'https://example.com',
        alertEmail: 'admin@example.com',
        secret: 'abc123',
      }),
    ).toEqual({
      url: 'https://example.com/payment/razorpay/webhook',
      alert_email: 'admin@example.com',
      secret: 'abc123',
      events: HANDLED_WEBHOOK_EVENTS,
    });
  });

  test('the validation amount is one unit', () => {
    expect(getValidationAmount()).toBe(1.0);
  });

  test('refreshing an access token maps the response to write values', () => {
    const now = new Date(2024, 0, 1, 12, 0, 0);
    expect(
      refreshAccessTokenValues(
        {
          access_token: 'new-access',
          expires_in: '3600',
          public_token: 'public',
          refresh_token: 'refresh',
        },
        now,
      ),
    ).toEqual({
      razorpay_public_token: 'public',
      razorpay_refresh_token: 'refresh',
      razorpay_access_token: 'new-access',
      razorpay_access_token_expiry: new Date(2024, 0, 1, 13, 0, 0),
    });
    expect(
      refreshAccessTokenValues({ expires_in: 3600, public_token: 'p', refresh_token: 'r' }, now),
    ).toBeNull();
  });
});
