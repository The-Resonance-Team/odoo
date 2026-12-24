import { describe, expect, test } from 'bun:test';

import {
  buildIntegrationListParams,
  buildIntegrationUpdatePlan,
  buildRequestHeaders,
  buildRequestUrl,
  checkAvailableCountryCurrencyIds,
  currencyCodeForCountry,
  getDefaultPaymentMethodCodes,
  getPaymobApiUrl,
  getSyncNotification,
  matchPaymobPaymentMethods,
  parseResponseError,
  readAccessToken,
} from '@odoo/addon-payment-paymob';
import type { PaymobGateway } from '@odoo/addon-payment-paymob';

// Expectations from odoo-old/addons/payment_paymob/models/payment_provider.py
// (Odoo 20 @ 67611077d3ee).

function gateway(
  overrides: Partial<PaymobGateway> & Pick<PaymobGateway, 'id' | 'created_at'>,
): PaymobGateway {
  return {
    gateway_type: 'VPC',
    integration_name: 'Card',
    integration_type: 'online',
    ...overrides,
  };
}

describe('_inverse_paymob_account_country_id (:73-84)', () => {
  test('the country decides the currency', () => {
    expect(currencyCodeForCountry('EG')).toBe('EGP');
    expect(currencyCodeForCountry('AE')).toBe('AED');
    expect(currencyCodeForCountry('OM')).toBe('OMR');
    expect(currencyCodeForCountry('SA')).toBe('SAR');
  });

  test('an empty or unknown country has no currency', () => {
    expect(currencyCodeForCountry(null)).toBeNull();
    expect(currencyCodeForCountry('')).toBeNull();
    expect(currencyCodeForCountry('US')).toBeNull();
  });
});

describe('_check_available_country_currency_ids (:56-70)', () => {
  test('none or one supported currency is accepted', () => {
    expect(checkAvailableCountryCurrencyIds([])).toBeNull();
    expect(checkAvailableCountryCurrencyIds(['EGP'])).toBeNull();
    expect(checkAvailableCountryCurrencyIds(['OMR'])).toBeNull();
  });

  test('more than one currency is refused first', () => {
    expect(checkAvailableCountryCurrencyIds(['EGP', 'USD'])).toBe(
      'Only one currency can be selected per Paymob account.',
    );
  });

  test('an unsupported currency is refused', () => {
    expect(checkAvailableCountryCurrencyIds(['USD'])).toBe(
      'Only currencies supported by Paymob can be selected.',
    );
  });
});

describe('_get_default_payment_method_codes (:87-93)', () => {
  test('Paymob returns its set, another provider delegates', () => {
    expect([...(getDefaultPaymentMethodCodes('paymob') ?? [])]).toEqual(['card']);
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('action_sync_paymob_payment_methods (:96-139)', () => {
  test('the integrations list parameters', () => {
    expect(buildIntegrationListParams(true)).toEqual({
      is_plugin: 'true',
      page_size: 500,
      is_deprecated: 'false',
      is_standalone: 'false',
      is_live: true,
    });
    expect(buildIntegrationListParams(false).is_live).toBe(false);
  });

  test('a missing gateway warns, a complete match succeeds', () => {
    expect(getSyncNotification(1, 2)).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'warning',
        title: 'Payment methods not found',
        message: 'Not all enabled payment methods were found on your account.',
      },
    });
    expect(getSyncNotification(2, 2)).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'success',
        title: 'Successfully synchronized with Paymob',
        message: 'Payment methods have been successfully set up!',
      },
    });
  });
});

describe('_match_paymob_payment_methods (:142-187)', () => {
  test('newest gateway wins and each method matches once', () => {
    const matched = matchPaymobPaymentMethods(
      [
        gateway({ id: 1, created_at: '2025-01-01T00:00:00', integration_name: 'Card old' }),
        gateway({ id: 2, created_at: '2025-02-01T00:00:00', integration_name: 'Card new' }),
        gateway({
          id: 3,
          created_at: '2025-03-01T00:00:00',
          gateway_type: 'CAGG',
          integration_name: 'Kiosk',
        }),
      ],
      ['card', 'kiosk'],
    );
    expect(matched.map((item) => item.id)).toEqual([3, 2]);
  });

  test('Apple Pay, Google Pay, saved cards and authorize/capture cards are skipped', () => {
    const matched = matchPaymobPaymentMethods(
      [
        gateway({ id: 1, created_at: '2025-01-01T00:00:00', integration_name: 'Apple Pay' }),
        gateway({ id: 2, created_at: '2025-01-02T00:00:00', integration_name: 'Google Pay' }),
        gateway({ id: 3, created_at: '2025-01-03T00:00:00', integration_type: 'moto' }),
        gateway({ id: 4, created_at: '2025-01-04T00:00:00', is_auth: true }),
        gateway({ id: 5, created_at: '2025-01-05T00:00:00' }),
      ],
      ['card'],
    );
    expect(matched.map((item) => item.id)).toEqual([5]);
  });

  test('unmapped gateway types and unavailable methods are ignored', () => {
    const matched = matchPaymobPaymentMethods(
      [
        gateway({ id: 1, created_at: '2025-01-01T00:00:00', gateway_type: 'UNKNOWN' }),
        gateway({ id: 2, created_at: '2025-01-02T00:00:00', gateway_type: 'UIG' }),
      ],
      ['card'],
    );
    expect(matched).toEqual([]);
  });

  test('an unparseable created_at raises like datetime.fromisoformat', () => {
    expect(() =>
      matchPaymobPaymentMethods([gateway({ id: 1, created_at: 'not-a-date' })], ['card']),
    ).toThrow();
  });
});

describe('_update_payment_method_integration_names (:190-212)', () => {
  test('the integration name is the code without underscores plus the environment', () => {
    expect(
      buildIntegrationUpdatePlan(
        [gateway({ id: 7, created_at: '2025-01-01', gateway_type: 'CAGG' })],
        {
          isLive: false,
          hasInstallmentsPaymentMethod: false,
        },
      ),
    ).toEqual([{ id: 7, integrationName: 'kiosktest' }]);
    expect(
      buildIntegrationUpdatePlan([gateway({ id: 8, created_at: '2025-01-01' })], {
        isLive: true,
        hasInstallmentsPaymentMethod: false,
      }),
    ).toEqual([{ id: 8, integrationName: 'cardlive' }]);
  });

  test('installment card gateways need the installments payment method', () => {
    const installmentsGateway = gateway({ id: 9, created_at: '2025-01-01', installments: true });
    expect(
      buildIntegrationUpdatePlan([installmentsGateway], {
        isLive: false,
        hasInstallmentsPaymentMethod: false,
      }),
    ).toEqual([]);
    expect(
      buildIntegrationUpdatePlan([installmentsGateway], {
        isLive: false,
        hasInstallmentsPaymentMethod: true,
      }),
    ).toEqual([{ id: 9, integrationName: 'installmentsegtest' }]);
  });
});

describe('_build_request_url and _paymob_get_api_url (:215-233)', () => {
  test('the URL is the country prefix plus the endpoint', () => {
    expect(getPaymobApiUrl('EG')).toBe('https://accept.paymob.com');
    expect(getPaymobApiUrl('AE')).toBe('https://uae.paymob.com');
    expect(getPaymobApiUrl('OM')).toBe('https://oman.paymob.com');
    expect(getPaymobApiUrl('SA')).toBe('https://ksa.paymob.com');
    expect(buildRequestUrl('paymob', '/api/auth/tokens', getPaymobApiUrl('EG'))).toBe(
      'https://accept.paymob.com/api/auth/tokens',
    );
    expect(buildRequestUrl('stripe', '/api/auth/tokens', getPaymobApiUrl('EG'))).toBeNull();
  });

  test("a missing country is Odoo's ValidationError, an unknown one raises", () => {
    expect(() => getPaymobApiUrl(null)).toThrow('The account country is not set.');
    expect(() => getPaymobApiUrl('US')).toThrow();
  });
});

describe('_build_request_headers (:236-246)', () => {
  test('client requests use the secret key', () => {
    expect(
      buildRequestHeaders({ isClientRequest: true, secretKey: 'sk', accessToken: 'token' }),
    ).toEqual({ Authorization: 'Bearer sk' });
  });

  test('server requests use the access token', () => {
    expect(buildRequestHeaders({ accessToken: 'token' })).toEqual({
      Authorization: 'Bearer token',
    });
  });

  test('the token refresh request is unauthenticated', () => {
    expect(
      buildRequestHeaders({
        isRefreshTokenRequest: true,
        isClientRequest: true,
        secretKey: 'sk',
        accessToken: 'token',
      }),
    ).toEqual({ Authorization: 'Bearer ' });
  });
});

describe('_paymob_fetch_access_token (:249-266)', () => {
  test('the token is read from the response', () => {
    expect(readAccessToken({ token: 'abc' })).toBe('abc');
  });

  test("a missing token raises Odoo's message", () => {
    expect(() => readAccessToken({})).toThrow('Could not generate a new access token.');
    expect(() => readAccessToken({ token: '' })).toThrow('Could not generate a new access token.');
  });
});

describe('_parse_response_error (:269-281)', () => {
  test('blank-field errors name the billing fields', () => {
    const response = JSON.stringify({
      detail: 'This field may not be blank.',
      billing_data: { first_name: ['required'], email: ['required'] },
    });
    expect(parseResponseError(response)).toBe(
      'The following fields must be filled: first_name, email',
    );
  });

  test('other errors keep the raw response text', () => {
    expect(parseResponseError('Invalid API key')).toBe('Invalid API key');
  });
});
