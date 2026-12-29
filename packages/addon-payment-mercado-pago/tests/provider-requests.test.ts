import { describe, expect, test } from 'bun:test';

import {
  ACCESS_TOKEN_BACKDATE_MS,
  PLATFORM_ID,
  accessTokenExpiry,
  accessTokenWriteValues,
  buildRequestHeaders,
  buildRequestUrl,
  isAccessTokenValid,
  parseResponseError,
  refreshTokenPayload,
} from '@odoo/addon-payment-mercado-pago';

// payment_provider.py:255-339 (Odoo 20 @ 67611077d3ee).
describe('_build_request_url (:257-265)', () => {
  test('proxy requests go to the Odoo proxy', () => {
    expect(buildRequestUrl('1/authorize', { isProxyRequest: true })).toBe(
      'https://mercadopago.api.odoo.com/api/mercado_pago/1/authorize',
    );
  });

  test('other requests go to Mercado Pago', () => {
    expect(buildRequestUrl('/checkout/preferences')).toBe(
      'https://api.mercadopago.com/checkout/preferences',
    );
    expect(buildRequestUrl('v1/payments')).toBe('https://api.mercadopago.com/v1/payments');
  });
});

describe('_build_request_headers (:267-292)', () => {
  test('the platform id is always sent', () => {
    expect(buildRequestHeaders({ method: 'GET', accessToken: 'tok' })['X-Platform-Id']).toBe(
      PLATFORM_ID,
    );
    expect(buildRequestHeaders({ method: 'POST', isProxyRequest: true })['X-Platform-Id']).toBe(
      PLATFORM_ID,
    );
  });

  test('the idempotency key is only sent on POST with a key', () => {
    expect(
      buildRequestHeaders({ method: 'POST', idempotencyKey: 'key', accessToken: 'tok' })[
        'X-Idempotency-Key'
      ],
    ).toBe('key');
    expect(
      buildRequestHeaders({ method: 'GET', idempotencyKey: 'key', accessToken: 'tok' })[
        'X-Idempotency-Key'
      ],
    ).toBeUndefined();
    expect(
      buildRequestHeaders({ method: 'POST', accessToken: 'tok' })['X-Idempotency-Key'],
    ).toBeUndefined();
  });

  test('the bearer token is sent except on proxy and refresh requests', () => {
    expect(buildRequestHeaders({ method: 'GET', accessToken: 'tok' }).Authorization).toBe(
      'Bearer tok',
    );
    expect(
      buildRequestHeaders({ method: 'POST', isProxyRequest: true }).Authorization,
    ).toBeUndefined();
    expect(
      buildRequestHeaders({ method: 'POST', isRefreshTokenRequest: true }).Authorization,
    ).toBeUndefined();
  });

  test('a missing access token is an error instead of an Odoo fetch', () => {
    expect(() => buildRequestHeaders({ method: 'GET' })).toThrow('access token');
  });
});

describe('_mercado_pago_fetch_access_token (:294-333)', () => {
  test('a token without expiry (legacy) is valid', () => {
    expect(isAccessTokenValid({ accessToken: 'legacy', expiry: null }, 1000)).toBe(true);
  });

  test('a token is valid until its expiry, inclusive', () => {
    expect(isAccessTokenValid({ accessToken: 't', expiry: 1000 }, 999)).toBe(true);
    expect(isAccessTokenValid({ accessToken: 't', expiry: 1000 }, 1000)).toBe(true);
    expect(isAccessTokenValid({ accessToken: 't', expiry: 1000 }, 1001)).toBe(false);
  });

  test('a missing token is never valid', () => {
    expect(isAccessTokenValid({ accessToken: null, expiry: null }, 0)).toBe(false);
  });

  // test_token_refresh_sends_is_live_to_the_proxy
  test('the refresh payload carries is_live and the lowercased country', () => {
    expect(
      refreshTokenPayload({ refreshToken: 'R', accountCountryCode: 'MX', isLive: true }),
    ).toEqual({ refresh_token: 'R', account_country_code: 'mx', is_live: true });
  });

  test('expiry is now + expires_in - 31 days', () => {
    const now = 1_700_000_000_000;
    expect(accessTokenExpiry(now, 15_552_000)).toBe(
      now + 15_552_000_000 - ACCESS_TOKEN_BACKDATE_MS,
    );
    expect(accessTokenExpiry(now, '15552000')).toBe(
      now + 15_552_000_000 - ACCESS_TOKEN_BACKDATE_MS,
    );
    expect(ACCESS_TOKEN_BACKDATE_MS).toBe(31 * 24 * 60 * 60 * 1000);
  });

  test('the written values are token, expiry and refresh token', () => {
    const now = 0;
    expect(
      accessTokenWriteValues({
        access_token: 'A',
        refresh_token: 'R',
        expires_in: 1000,
        now,
      }),
    ).toEqual({
      mercado_pago_access_token: 'A',
      mercado_pago_access_token_expiry: 1000 * 1000 - ACCESS_TOKEN_BACKDATE_MS,
      mercado_pago_refresh_token: 'R',
    });
  });
});

describe('_parse_response_error (:335-339)', () => {
  test('reads the message of the decoded body', () => {
    expect(parseResponseError({ message: 'Account mismatch' })).toBe('Account mismatch');
  });

  test('a missing, null or non-string message', () => {
    expect(parseResponseError({})).toBe('');
    expect(parseResponseError(null)).toBe('');
    expect(parseResponseError('text')).toBe('');
    expect(parseResponseError({ message: null })).toBe('');
    expect(parseResponseError({ message: 42 })).toBe('42');
  });
});
