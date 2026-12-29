import { describe, expect, test } from 'bun:test';

import {
  AUTH_RETURN_URL,
  RETURN_URL,
  WEBHOOK_URL,
  checkWebhookSignature,
  parseAuthorizationResponse,
  planWebhookProcessing,
  shouldVerifyRedirect,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_flutterwave/controllers/main.py and
// tests/test_processing_flows.py.
describe('routes', () => {
  test('the controller routes match main.py', () => {
    expect(RETURN_URL).toBe('/payment/flutterwave/return');
    expect(AUTH_RETURN_URL).toBe('/payment/flutterwave/auth_return');
    expect(WEBHOOK_URL).toBe('/payment/flutterwave/webhook');
  });
});

describe('shouldVerifyRedirect', () => {
  test('a non-cancelled redirect is verified', () => {
    // test_redirect_notification_triggers_processing
    expect(shouldVerifyRedirect({ status: 'successful' })).toBe(true);
    expect(shouldVerifyRedirect({})).toBe(true);
  });

  test('a cancelled redirect is not verified', () => {
    expect(shouldVerifyRedirect({ status: 'cancelled' })).toBe(false);
  });
});

describe('parseAuthorizationResponse', () => {
  test('a stringified JSON response is parsed, an empty one is {}', () => {
    // flutterwave_return_from_authorization
    expect(parseAuthorizationResponse('{"status":"successful","tx_ref":"tx-1"}')).toEqual({
      status: 'successful',
      tx_ref: 'tx-1',
    });
    expect(parseAuthorizationResponse(null)).toEqual({});
    expect(parseAuthorizationResponse('')).toEqual({});
  });

  test('invalid JSON raises', () => {
    expect(() => parseAuthorizationResponse('{oops')).toThrow();
  });
});

describe('checkWebhookSignature', () => {
  test('matching signatures are valid', () => {
    // test_webhook_notification_triggers_signature_check
    expect(checkWebhookSignature('coincoin', 'coincoin')).toEqual({ valid: true });
  });

  test('a missing, wrong or unexpected signature is rejected', () => {
    expect(checkWebhookSignature(null, 'coincoin')).toEqual({ valid: false, reason: 'missing' });
    expect(checkWebhookSignature('wrong', 'coincoin')).toEqual({ valid: false, reason: 'invalid' });
    expect(checkWebhookSignature('coincoin', null)).toEqual({ valid: false, reason: 'invalid' });
  });
});

describe('planWebhookProcessing', () => {
  const paymentData = { tx_ref: 'tx-1', status: 'successful' };

  test('a charge.completed webhook with a found transaction and valid signature records', () => {
    // test_webhook_notification_triggers_processing
    const plan = planWebhookProcessing(
      { event: 'charge.completed', data: paymentData },
      'coincoin',
      'coincoin',
      true,
    );
    expect(plan).toEqual({
      paymentData,
      signature: { valid: true },
      record: true,
    });
  });

  test('another event is ignored', () => {
    expect(
      planWebhookProcessing({ event: 'transfer.completed', data: paymentData }, 's', 's', true),
    ).toEqual({ paymentData: null, signature: null, record: false });
  });

  test('the signature is only checked when the transaction exists', () => {
    expect(
      planWebhookProcessing({ event: 'charge.completed', data: paymentData }, null, 's', false),
    ).toEqual({ paymentData, signature: null, record: false });
  });

  test('an invalid signature does not record', () => {
    const plan = planWebhookProcessing(
      { event: 'charge.completed', data: paymentData },
      'wrong',
      'coincoin',
      true,
    );
    expect(plan.signature).toEqual({ valid: false, reason: 'invalid' });
    expect(plan.record).toBe(false);
  });
});
