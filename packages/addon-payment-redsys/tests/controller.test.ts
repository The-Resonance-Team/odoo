import { describe, expect, test } from 'bun:test';

import {
  RETURN_URL,
  WEBHOOK_URL,
  decodeNotification,
  signaturesMatch,
} from '@odoo/addon-payment-redsys';

import { ENCODED_MERCHANT_PARAMETERS, MERCHANT_PARAMETERS } from './fixtures';

// Source: addons/payment_redsys/controllers/main.py:16-61.
describe('Redsys controller decisions', () => {
  test('the route paths are the Odoo ones (main.py:17-18)', () => {
    expect(RETURN_URL).toBe('/payment/redsys/return');
    expect(WEBHOOK_URL).toBe('/payment/redsys/webhook');
  });

  test('the notification merchant parameters decode (main.py:27,49)', () => {
    expect(decodeNotification({ Ds_MerchantParameters: ENCODED_MERCHANT_PARAMETERS })).toEqual(
      MERCHANT_PARAMETERS,
    );
    expect(() => decodeNotification({})).toThrow(TypeError);
  });

  test('signature comparison refuses missing or different signatures', () => {
    expect(signaturesMatch('abc', 'abc')).toBe(true);
    expect(signaturesMatch('abc', 'abd')).toBe(false);
    expect(signaturesMatch('abc', 'abcd')).toBe(false);
    expect(signaturesMatch(undefined, 'abc')).toBe(false);
    expect(signaturesMatch('abc', undefined)).toBe(false);
    expect(signaturesMatch('', '')).toBe(false);
  });
});
