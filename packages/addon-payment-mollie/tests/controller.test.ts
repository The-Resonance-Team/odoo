import { describe, expect, test } from 'bun:test';

import { getWebhookResult, planPaymentVerification } from '@odoo/addon-payment-mollie';

// Ported from payment_mollie/controllers/main.py (@ 67611077d3ee).
describe('planPaymentVerification', () => {
  test('a payment without a matching transaction is ignored', () => {
    expect(planPaymentVerification(false, 'tr_ABCxyz0123')).toEqual({ action: 'skip' });
  });

  test('a matched transaction fetches its provider reference', () => {
    expect(planPaymentVerification(true, 'tr_ABCxyz0123')).toEqual({
      action: 'fetch',
      endpoint: '/payments/tr_ABCxyz0123',
    });
  });
});

describe('getWebhookResult', () => {
  test('a failed verification is a service unavailable', () => {
    expect(getWebhookResult(true)).toBe('service-unavailable');
  });

  test('a processed notification is acknowledged', () => {
    expect(getWebhookResult(false)).toBe('acknowledge');
  });
});
