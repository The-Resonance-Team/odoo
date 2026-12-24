import { describe, expect, test } from 'bun:test';

import {
  computeWebhookSignature,
  extractCreatedPaymentOutput,
  isValidWorldlineProvider,
  verifySignature,
} from '@odoo/addon-payment-worldline';

// Expected value computed independently with
// openssl dgst -sha256 -hmac dummy -binary | openssl base64 -A.
const BODY = '{"payment":{"id":"1234567890_0"}}';
const SIGNATURE = '57H7BOm0+UUr7qNKDplQKp1gxHYTaMXciA+kvbNiKTA=';

describe('worldline_return_from_checkout provider guard (controllers/main.py)', () => {
  test('an existing Worldline provider passes', () => {
    expect(isValidWorldlineProvider({ code: 'worldline' })).toBe(true);
  });

  test('a missing provider or another provider is forbidden', () => {
    expect(isValidWorldlineProvider(null)).toBe(false);
    expect(isValidWorldlineProvider(undefined)).toBe(false);
    expect(isValidWorldlineProvider({ code: 'custom' })).toBe(false);
  });

  test('the created payment output defaults to an empty object', () => {
    expect(extractCreatedPaymentOutput({ createdPaymentOutput: { id: 1 } })).toEqual({ id: 1 });
    expect(extractCreatedPaymentOutput({})).toEqual({});
    expect(extractCreatedPaymentOutput({ createdPaymentOutput: null })).toEqual({});
  });
});

describe('worldline_webhook signature (controllers/main.py)', () => {
  test('is the base64 HMAC-SHA256 of the raw body with the webhook secret', () => {
    expect(computeWebhookSignature('dummy', BODY)).toBe(SIGNATURE);
  });

  test('accepts the bytes of the body as well', () => {
    expect(computeWebhookSignature('dummy', new TextEncoder().encode(BODY))).toBe(SIGNATURE);
  });
});

describe('payment_utils.verify_signature (payment/utils.py)', () => {
  test('a matching signature passes', () => {
    expect(verifySignature(SIGNATURE, SIGNATURE)).toBe(true);
  });

  test('a different signature fails', () => {
    expect(verifySignature('AAAA', SIGNATURE)).toBe(false);
    expect(verifySignature(SIGNATURE.slice(0, -1) + 'A', SIGNATURE)).toBe(false);
  });

  test('a missing or empty signature fails', () => {
    expect(verifySignature(null, SIGNATURE)).toBe(false);
    expect(verifySignature(undefined, SIGNATURE)).toBe(false);
    expect(verifySignature('', SIGNATURE)).toBe(false);
    expect(verifySignature(SIGNATURE, '')).toBe(false);
  });

  test('different lengths fail without throwing', () => {
    expect(verifySignature('short', SIGNATURE)).toBe(false);
  });
});
