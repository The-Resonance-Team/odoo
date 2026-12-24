import { describe, expect, test } from 'bun:test';

import {
  OAUTH_URL,
  accessTokenNeedsRefresh,
  authorizationHeader,
  parseResponseError,
  requestAuth,
  requestUrl,
} from '@odoo/addon-payment-razorpay';

// payment_provider.py:267-303 (Odoo 20 @ 67611077d3ee).
describe('provider request helpers', () => {
  const now = new Date(2024, 0, 1, 12, 0, 0);
  const base = {
    isProxyRequest: false,
    accessToken: 'access',
    keyId: null,
    accessTokenExpiry: new Date(2024, 0, 1, 11, 0, 0),
    now,
  };

  test('an expired access token without a key id is refreshed', () => {
    expect(accessTokenNeedsRefresh(base)).toBe(true);
    expect(
      accessTokenNeedsRefresh({ ...base, accessTokenExpiry: new Date(2024, 0, 1, 13, 0, 0) }),
    ).toBe(false);
    expect(accessTokenNeedsRefresh({ ...base, isProxyRequest: true })).toBe(false);
    expect(accessTokenNeedsRefresh({ ...base, keyId: 'rzp_123' })).toBe(false);
    expect(accessTokenNeedsRefresh({ ...base, accessToken: null })).toBe(false);
  });

  test('the bearer header', () => {
    expect(authorizationHeader('access')).toEqual({ Authorization: 'Bearer access' });
    expect(authorizationHeader(null)).toBeNull();
  });

  test('request URLs: Razorpay API, OAuth proxy, or delegate', () => {
    expect(requestUrl({ isRazorpay: true, endpoint: 'orders' })).toBe(
      'https://api.razorpay.com/v1/orders',
    );
    expect(requestUrl({ isRazorpay: true, endpoint: 'orders', apiVersion: 'v2' })).toBe(
      'https://api.razorpay.com/v2/orders',
    );
    expect(
      requestUrl({ isRazorpay: true, endpoint: '2/refresh_access_token', isProxyRequest: true }),
    ).toBe(`${OAUTH_URL}2/refresh_access_token`);
    expect(requestUrl({ isRazorpay: false, endpoint: 'orders' })).toBeNull();
  });

  test('request auth: basic for direct requests, none for proxy, or delegate', () => {
    expect(
      requestAuth({
        isRazorpay: true,
        isProxyRequest: false,
        keyId: 'rzp_123',
        keySecret: 'secret',
      }),
    ).toEqual({ kind: 'basic', username: 'rzp_123', password: 'secret' });
    expect(
      requestAuth({
        isRazorpay: true,
        isProxyRequest: true,
        keyId: 'rzp_123',
        keySecret: 'secret',
      }),
    ).toEqual({ kind: 'none' });
    expect(
      requestAuth({ isRazorpay: true, isProxyRequest: false, keyId: null, keySecret: null }),
    ).toEqual({ kind: 'none' });
    expect(
      requestAuth({ isRazorpay: false, isProxyRequest: false, keyId: 'x', keySecret: 'y' }),
    ).toEqual({ kind: 'delegate' });
  });

  test('the response error description', () => {
    expect(parseResponseError({ error: { description: 'Bad request' } })).toBe('Bad request');
    expect(parseResponseError({ error: {} })).toBe('');
    expect(parseResponseError({})).toBe('');
    expect(parseResponseError(null)).toBe('');
  });
});
