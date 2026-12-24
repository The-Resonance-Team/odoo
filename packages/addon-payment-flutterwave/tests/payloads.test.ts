import { describe, expect, test } from 'bun:test';

import {
  buildTokenChargeData,
  buildVerifyRequest,
  normalizePartnerPhone,
  paymentLinkRenderingValues,
} from '../index';

describe('normalizePartnerPhone', () => {
  test('a plus becomes 00 and every non-digit is dropped', () => {
    expect(normalizePartnerPhone('+234 801-234')).toBe('00234801234');
    expect(normalizePartnerPhone('+1 (555) 010-9999')).toBe('0015550109999');
  });

  test('a missing phone is empty', () => {
    expect(normalizePartnerPhone(null)).toBe('');
    expect(normalizePartnerPhone(undefined)).toBe('');
  });
});

describe('paymentLinkRenderingValues', () => {
  test('the payment link is the api url with a get method', () => {
    // test_no_item_missing_from_rendering_values
    expect(paymentLinkRenderingValues('https://dummy.com')).toEqual({
      api_url: 'https://dummy.com',
      http_method: 'get',
    });
  });
});

describe('buildTokenChargeData', () => {
  test('the token charge payload carries the token, customer and auth redirect', () => {
    expect(
      buildTokenChargeData({
        token: 'flw-token',
        customerEmail: 'user@example.com',
        amount: 42.5,
        currency: 'USD',
        companyCountryCode: 'NG',
        reference: 'tx-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        ipAddress: '203.0.113.7',
        baseUrl: 'https://example.com',
      }),
    ).toEqual({
      token: 'flw-token',
      email: 'user@example.com',
      amount: 42.5,
      currency: 'USD',
      country: 'NG',
      tx_ref: 'tx-1',
      first_name: 'Ada',
      last_name: 'Lovelace',
      ip: '203.0.113.7',
      redirect_url: 'https://example.com/payment/flutterwave/auth_return',
    });
  });

  test('a company without a country sends a null country', () => {
    const data = buildTokenChargeData({
      token: 't',
      customerEmail: 'e',
      amount: 1,
      currency: 'USD',
      companyCountryCode: null,
      reference: 'r',
      firstName: 'A',
      lastName: 'B',
      ipAddress: '',
      baseUrl: 'https://example.com/odoo',
    });
    expect(data.country).toBeNull();
    expect(data.redirect_url).toBe('https://example.com/odoo/payment/flutterwave/auth_return');
  });
});

describe('buildVerifyRequest', () => {
  test('the verification request targets the reference endpoint', () => {
    expect(buildVerifyRequest('tx-1')).toEqual({
      endpoint: 'transactions/verify_by_reference',
      params: { tx_ref: 'tx-1' },
    });
  });
});
