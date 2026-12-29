import { describe, expect, test } from 'bun:test';

import {
  buildPayuAccessTokenPayload,
  buildPayuAuthorizationErrorContext,
  buildPayuCredentialEndpoint,
  buildPayuCredentialsWriteValues,
  buildPayuOnboardingUrl,
  buildPayuProviderRedirectUrl,
  checkPayuOnboardingCurrency,
  checkPayuOnboardingProvider,
  extractPayuOAuthCredentials,
  parsePayuAuthorizationReturn,
} from '../index';

// Odoo 20 sources: odoo-old/addons/payment_payu/models/payment_provider.py
// :62-91 and controllers/onboarding.py:25-84 (pinned 67611077d3ee).
// payment_payu ships no test for these helpers; the cases derive from the
// source. The encoded URL was checked against Python's urlencode.

describe('buildPayuOnboardingUrl (action_start_onboarding, payment_provider.py:85-91)', () => {
  test('builds the OAuth authorize URL with urlencode semantics', () => {
    expect(
      buildPayuOnboardingUrl({
        providerId: 7,
        csrfToken: "abc def/+=&~*'()!",
        baseUrl: 'http://localhost:8069',
      }),
    ).toBe(
      'https://payu.api.odoo.com/api/payu/1/authorize?provider_id=7&csrf_token=abc+def%2F%2B%3D%26~%2A%27%28%29%21&return_url=http%3A%2F%2Flocalhost%3A8069%2Fpayment%2Fpayu%2Foauth%2Freturn',
    );
  });

  test('joins a base URL that already has a path', () => {
    expect(
      buildPayuOnboardingUrl({
        providerId: 1,
        csrfToken: 't',
        baseUrl: 'https://example.com/odoo',
      }),
    ).toContain('return_url=https%3A%2F%2Fexample.com%2Fodoo%2Fpayment%2Fpayu%2Foauth%2Freturn');
  });
});

describe('checkPayuOnboardingCurrency (action_start_onboarding, payment_provider.py:76-83)', () => {
  test('INR is supported, any other currency is not', () => {
    expect(checkPayuOnboardingCurrency('INR')).toBeNull();
    expect(checkPayuOnboardingCurrency('EUR')).toBe('unsupported-currency');
  });
});

describe('parsePayuAuthorizationReturn (onboarding.py:37-40)', () => {
  test('extracts the PayU data and the Odoo metadata', () => {
    expect(
      parsePayuAuthorizationReturn({
        merchant_id: 'merchant',
        auth_code: 'code',
        provider_id: '7',
        csrf_token: 'token',
      }),
    ).toEqual({
      merchantId: 'merchant',
      authorizationCode: 'code',
      providerId: 7,
      csrfToken: 'token',
    });
  });

  test('merchant_id and auth_code are optional', () => {
    expect(parsePayuAuthorizationReturn({ provider_id: '7', csrf_token: 'token' })).toEqual({
      merchantId: null,
      authorizationCode: null,
      providerId: 7,
      csrfToken: 'token',
    });
  });

  test('provider_id and csrf_token are required', () => {
    expect(() => parsePayuAuthorizationReturn({ csrf_token: 'token' })).toThrow(
      'provider_id is required',
    );
    expect(() => parsePayuAuthorizationReturn({ provider_id: '7' })).toThrow(
      'csrf_token is required',
    );
  });

  test('a non-integer provider id is rejected like int()', () => {
    expect(() => parsePayuAuthorizationReturn({ provider_id: 'x', csrf_token: 't' })).toThrow();
    expect(() => parsePayuAuthorizationReturn({ provider_id: '7.5', csrf_token: 't' })).toThrow();
  });
});

describe('checkPayuOnboardingProvider (onboarding.py:41-45)', () => {
  test('an existing PayU provider passes', () => {
    expect(checkPayuOnboardingProvider({ exists: true, code: 'payu' })).toBeNull();
  });

  test('a missing provider or another provider code is rejected', () => {
    expect(checkPayuOnboardingProvider({ exists: false, code: null })).toBe('provider-not-found');
    expect(checkPayuOnboardingProvider({ exists: true, code: 'stripe' })).toBe(
      'provider-not-found',
    );
  });
});

describe('onboarding URL and payload helpers (onboarding.py:52-75)', () => {
  test('the provider form URL', () => {
    expect(buildPayuProviderRedirectUrl(12, 7)).toBe('/odoo/action-12/7');
  });

  test('the proxy access-token payload', () => {
    expect(buildPayuAccessTokenPayload('auth-code')).toEqual({
      authorization_code: 'auth-code',
      redirect_uri: 'https://payu.api.odoo.com/api/payu/1/redirect',
    });
  });

  test('the credential endpoint', () => {
    expect(buildPayuCredentialEndpoint('merchant')).toBe('/api/v1/merchants/merchant/credential');
  });
});

describe('extractPayuOAuthCredentials (onboarding.py:75)', () => {
  test('reads data.credentials.prod_key and prod_salt', () => {
    expect(
      extractPayuOAuthCredentials({
        data: { credentials: { prod_key: 'key', prod_salt: 'salt' } },
      }),
    ).toEqual({ keyId: 'key', merchantSalt: 'salt' });
  });

  test('missing levels and non-string values are null', () => {
    expect(extractPayuOAuthCredentials({})).toEqual({ keyId: null, merchantSalt: null });
    expect(extractPayuOAuthCredentials({ data: null })).toEqual({
      keyId: null,
      merchantSalt: null,
    });
    expect(
      extractPayuOAuthCredentials({ data: { credentials: { prod_key: 5, prod_salt: false } } }),
    ).toEqual({ keyId: null, merchantSalt: null });
  });
});

describe('buildPayuCredentialsWriteValues (onboarding.py:76-83)', () => {
  test('saves the credentials and publishes the provider as live', () => {
    expect(buildPayuCredentialsWriteValues({ keyId: 'key', merchantSalt: 'salt' })).toEqual({
      payu_key_id: 'key',
      payu_merchant_salt: 'salt',
      is_live: true,
      is_published: true,
    });
    expect(buildPayuCredentialsWriteValues({ keyId: null, merchantSalt: null })).toEqual({
      payu_key_id: null,
      payu_merchant_salt: null,
      is_live: true,
      is_published: true,
    });
  });
});

describe('buildPayuAuthorizationErrorContext (onboarding.py:71-74)', () => {
  test('holds the error message and the provider URL', () => {
    expect(buildPayuAuthorizationErrorContext('boom', '/odoo/action-12/7')).toEqual({
      error_message: 'boom',
      provider_url: '/odoo/action-12/7',
    });
  });
});
