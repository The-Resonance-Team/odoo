import { describe, expect, test } from 'bun:test';

import {
  accountCountryCurrency,
  buildOnboardingUrl,
  checkCurrencyIsSupported,
  checkCredentialsBeforeTokenization,
  checkOnboardingAllowed,
  defaultPaymentMethodCodes,
  isLiveChangeBlocked,
  mercadoPagoLocale,
  onboardingAction,
  resetValues,
} from '@odoo/addon-payment-mercado-pago';

// payment_provider.py (Odoo 20 @ 67611077d3ee); the Odoo test file is
// addons/payment_mercado_pago/tests/test_payment_provider.py.
describe('locale', () => {
  // test_locale_resolves_from_website_language
  test('a supported website language maps to its country locale', () => {
    for (const [lang, expected] of [
      ['pt_BR', 'pt-BR'],
      ['es_AR', 'es-AR'],
      ['es_MX', 'es-MX'],
    ] as const) {
      expect(mercadoPagoLocale({ lang, companyCountryCode: null })).toBe(expected);
    }
  });

  // test_locale_falls_back_to_company_country_for_es_419
  test('es_419 resolves through the company country', () => {
    expect(mercadoPagoLocale({ lang: 'es_419', companyCountryCode: 'MX' })).toBe('es-MX');
  });

  // test_locale_defaults_for_unsupported_language
  test('an unsupported language falls back to en-US', () => {
    expect(mercadoPagoLocale({ lang: 'fr_FR', companyCountryCode: 'MX' })).toBe('en-US');
  });

  // test_locale_defaults_for_missing_language
  test('a missing language falls back to en-US', () => {
    expect(mercadoPagoLocale({ lang: null, companyCountryCode: 'MX' })).toBe('en-US');
  });

  test('es_419 without a company country falls back to en-US', () => {
    expect(mercadoPagoLocale({ lang: 'es_419', companyCountryCode: null })).toBe('en-US');
  });
});

describe('_inverse_mercado_pago_account_country_id (payment_provider.py:59-70)', () => {
  test('maps the account country to its currency', () => {
    expect(accountCountryCurrency('MX')).toBe('MXN');
    expect(accountCountryCurrency('BR')).toBe('BRL');
    expect(accountCountryCurrency('FR')).toBeUndefined();
    expect(accountCountryCurrency(null)).toBeUndefined();
  });
});

describe('_check_currency_is_supported (payment_provider.py:74-89)', () => {
  test('a single matching currency is accepted', () => {
    expect(
      checkCurrencyIsSupported({ accountCountryCode: 'MX', availableCurrencyNames: ['MXN'] }),
    ).toBeNull();
  });

  test('a mismatching currency is refused', () => {
    expect(
      checkCurrencyIsSupported({ accountCountryCode: 'MX', availableCurrencyNames: ['USD'] }),
    ).toBe('Only the currency MXN is available for this account.');
  });

  test('several currencies are refused', () => {
    expect(
      checkCurrencyIsSupported({
        accountCountryCode: 'MX',
        availableCurrencyNames: ['MXN', 'USD'],
      }),
    ).toBe('Only the currency MXN is available for this account.');
  });

  test('no currency is refused', () => {
    expect(checkCurrencyIsSupported({ accountCountryCode: 'MX', availableCurrencyNames: [] })).toBe(
      'Only the currency MXN is available for this account.',
    );
  });

  test('no account country skips the constraint', () => {
    expect(
      checkCurrencyIsSupported({ accountCountryCode: null, availableCurrencyNames: [] }),
    ).toBeNull();
  });

  test('an unsupported country interpolates None like Odoo', () => {
    expect(checkCurrencyIsSupported({ accountCountryCode: 'FR', availableCurrencyNames: [] })).toBe(
      'Only the currency None is available for this account.',
    );
  });
});

describe('_check_mercado_pago_credentials_are_set_before_allowing_tokenization (:96-106)', () => {
  test('tokenization without a public key is refused', () => {
    expect(
      checkCredentialsBeforeTokenization({
        code: 'mercado_pago',
        allowTokenization: true,
        publicKey: null,
      }),
    ).toBe('Connect your account before enabling tokenization.');
  });

  test('a public key or no tokenization passes', () => {
    expect(
      checkCredentialsBeforeTokenization({
        code: 'mercado_pago',
        allowTokenization: true,
        publicKey: 'pk',
      }),
    ).toBeNull();
    expect(
      checkCredentialsBeforeTokenization({
        code: 'mercado_pago',
        allowTokenization: false,
        publicKey: null,
      }),
    ).toBeNull();
    expect(
      checkCredentialsBeforeTokenization({
        code: 'stripe',
        allowTokenization: true,
        publicKey: null,
      }),
    ).toBeNull();
  });
});

describe('write is_live guard (payment_provider.py:110-128)', () => {
  // test_switching_is_live_while_connected_is_blocked
  test('switching is_live on a connected account is blocked', () => {
    expect(
      isLiveChangeBlocked({
        code: 'mercado_pago',
        isLive: false,
        newIsLive: true,
        accessToken: 'TEST-4850554046279901-TEST-TEST',
        writesAccessToken: false,
      }),
    ).toBe(true);
  });

  test('new credentials in the same write are allowed', () => {
    expect(
      isLiveChangeBlocked({
        code: 'mercado_pago',
        isLive: false,
        newIsLive: true,
        accessToken: 'old',
        writesAccessToken: true,
      }),
    ).toBe(false);
  });

  test('an unconnected provider or an unchanged value is allowed', () => {
    expect(
      isLiveChangeBlocked({
        code: 'mercado_pago',
        isLive: false,
        newIsLive: true,
        accessToken: null,
        writesAccessToken: false,
      }),
    ).toBe(false);
    expect(
      isLiveChangeBlocked({
        code: 'mercado_pago',
        isLive: true,
        newIsLive: true,
        accessToken: 'tok',
        writesAccessToken: false,
      }),
    ).toBe(false);
    expect(
      isLiveChangeBlocked({
        code: 'stripe',
        isLive: false,
        newIsLive: true,
        accessToken: 'tok',
        writesAccessToken: false,
      }),
    ).toBe(false);
  });
});

describe('_get_default_payment_method_codes (:130-135)', () => {
  test('Mercado Pago returns the card set, others delegate', () => {
    expect(defaultPaymentMethodCodes('mercado_pago')).toEqual(['card']);
    expect(defaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('action_start_onboarding (:139-183)', () => {
  test('the country must be supported and the account country set', () => {
    expect(checkOnboardingAllowed({ companyCountryCode: 'US', accountCountryCode: 'MX' })).toBe(
      'Mercado Pago is not available in your country; please use another payment provider.',
    );
    expect(checkOnboardingAllowed({ companyCountryCode: null, accountCountryCode: 'MX' })).toBe(
      'Mercado Pago is not available in your country; please use another payment provider.',
    );
    expect(checkOnboardingAllowed({ companyCountryCode: 'MX', accountCountryCode: null })).toBe(
      'Set the account country before connecting the account.',
    );
    expect(
      checkOnboardingAllowed({ companyCountryCode: 'MX', accountCountryCode: 'MX' }),
    ).toBeNull();
  });

  // test_onboarding_sends_is_live_to_the_proxy
  test('the proxy URL carries the return URL, country and is_live', () => {
    const url = buildOnboardingUrl({
      baseUrl: 'https://shop.example.com',
      providerId: 7,
      csrfToken: 'csrf123',
      accountCountryCode: 'MX',
      isLive: false,
    });
    expect(url.startsWith('https://mercadopago.api.odoo.com/api/mercado_pago/1/authorize?')).toBe(
      true,
    );
    const query = new URLSearchParams(url.split('?')[1]);
    expect(query.get('is_live')).toBe('False');
    expect(query.get('account_country_code')).toBe('mx');
    const returnUrl = new URL(query.get('return_url') ?? '');
    expect(returnUrl.origin + returnUrl.pathname).toBe(
      'https://shop.example.com/payment/mercado_pago/oauth/return',
    );
    expect(returnUrl.searchParams.get('provider_id')).toBe('7');
    expect(returnUrl.searchParams.get('csrf_token')).toBe('csrf123');
  });

  test('a trailing slash on the base URL does not double', () => {
    const url = buildOnboardingUrl({
      baseUrl: 'https://shop.example.com/',
      providerId: 1,
      csrfToken: 't',
      accountCountryCode: 'BR',
      isLive: true,
    });
    const query = new URLSearchParams(url.split('?')[1]);
    expect(query.get('return_url')).toStartWith(
      'https://shop.example.com/payment/mercado_pago/oauth/return?',
    );
    expect(query.get('is_live')).toBe('True');
  });

  test('the action is a self-targeted URL action', () => {
    expect(onboardingAction('https://example.com')).toEqual({
      type: 'ir.actions.act_url',
      url: 'https://example.com',
      target: 'self',
    });
  });
});

describe('_get_reset_values (:185-197)', () => {
  // test_disconnecting_resets_is_live
  test('disconnecting clears the credentials and is_live', () => {
    expect(resetValues()).toEqual({
      is_live: false,
      mercado_pago_access_token: null,
      mercado_pago_access_token_expiry: null,
      mercado_pago_public_key: null,
      mercado_pago_refresh_token: null,
      allow_tokenization: false,
    });
    expect(resetValues()).not.toBe(resetValues());
  });
});
