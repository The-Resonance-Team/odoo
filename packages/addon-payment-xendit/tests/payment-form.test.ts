import { describe, expect, test } from 'bun:test';

import {
  getAuthenticationNavigation,
  resolveAuthenticationUrl,
  shouldRedirectToAuthenticationUrl,
} from '../index';

// Ported decision of odoo-old/addons/payment_xendit/static/src/interactions/payment_form.js
// _processTokenFlow (20-38).

const BASE = 'https://shop.example.com/checkout';

describe('token flow authentication redirect', () => {
  test('redirects only for xendit with a pending authentication URL', () => {
    expect(
      shouldRedirectToAuthenticationUrl({
        providerCode: 'xendit',
        processingValues: { pending_authentication_url: 'https://3ds.example.com/challenge' },
      }),
    ).toBe(true);
    expect(
      shouldRedirectToAuthenticationUrl({
        providerCode: 'xendit',
        processingValues: {},
      }),
    ).toBe(false);
    expect(
      shouldRedirectToAuthenticationUrl({
        providerCode: 'other',
        processingValues: { pending_authentication_url: 'https://3ds.example.com/challenge' },
      }),
    ).toBe(false);
  });

  test('resolves relative URLs against the page and accepts only http(s)', () => {
    expect(resolveAuthenticationUrl('/3ds/challenge', BASE)).toBe(
      'https://shop.example.com/3ds/challenge',
    );
    expect(resolveAuthenticationUrl('https://3ds.example.com/challenge', BASE)).toBe(
      'https://3ds.example.com/challenge',
    );
    expect(resolveAuthenticationUrl('javascript:alert(1)', BASE)).toBeNull();
    expect(resolveAuthenticationUrl('', BASE)).toBeNull();
    expect(resolveAuthenticationUrl(null, BASE)).toBeNull();
  });

  test('combines both decisions', () => {
    expect(
      getAuthenticationNavigation({
        providerCode: 'xendit',
        processingValues: { pending_authentication_url: '/3ds/challenge' },
        baseHref: BASE,
      }),
    ).toBe('https://shop.example.com/3ds/challenge');
    expect(
      getAuthenticationNavigation({
        providerCode: 'xendit',
        processingValues: { pending_authentication_url: 'javascript:alert(1)' },
        baseHref: BASE,
      }),
    ).toBeNull();
    expect(
      getAuthenticationNavigation({
        providerCode: 'other',
        processingValues: {},
        baseHref: BASE,
      }),
    ).toBeNull();
  });
});
