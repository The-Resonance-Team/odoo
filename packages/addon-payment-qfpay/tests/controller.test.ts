import { describe, expect, test } from 'bun:test';

import {
  isHandledWebhookEvent,
  parseWebhookBody,
  shouldQueryOnReturn,
  verifySignature,
  webhookAction,
} from '@odoo/addon-payment-qfpay';

describe('return from payment (controllers/main.py:14-22)', () => {
  test('non-final states are queried', () => {
    for (const state of ['draft', 'pending', 'authorized', 'error']) {
      expect(shouldQueryOnReturn(state)).toBe(true);
    }
  });

  test('final states are skipped (test_processing_flows.py:33-45)', () => {
    expect(shouldQueryOnReturn('done')).toBe(false);
    expect(shouldQueryOnReturn('cancel')).toBe(false);
  });
});

describe('webhook body (controllers/main.py:29-37)', () => {
  test('a JSON object is valid', () => {
    expect(parseWebhookBody('{"notify_type": "payment"}')).toEqual({
      status: 'valid',
      data: { notify_type: 'payment' },
    });
  });

  test('invalid JSON is rejected', () => {
    expect(parseWebhookBody('not json')).toEqual({ status: 'invalid' });
  });

  test('a JSON array or null is rejected', () => {
    expect(parseWebhookBody('[]')).toEqual({ status: 'invalid' });
    expect(parseWebhookBody('null')).toEqual({ status: 'invalid' });
  });
});

describe('webhook signature (payment/utils.py:248-263)', () => {
  test('valid, missing and invalid', () => {
    expect(verifySignature('ABC', 'ABC')).toBe('valid');
    expect(verifySignature(null, 'ABC')).toBe('missing');
    expect(verifySignature('ABC', 'ABD')).toBe('invalid');
    expect(verifySignature('ABC', null)).toBe('invalid');
  });
});

describe('webhook decision (controllers/main.py:24-55)', () => {
  const paymentBody = parseWebhookBody('{"notify_type": "payment"}');
  const signature = '5ED34AB65B1BD6B38F0C5E585C003F08';

  test('an invalid body is rejected', () => {
    expect(webhookAction({ body: { status: 'invalid' }, transactionFound: true })).toBe('reject');
  });

  test('unsupported notification types are ignored (test_processing_flows.py:70-83)', () => {
    expect(
      webhookAction({
        body: parseWebhookBody('{"notify_type": "refund"}'),
        transactionFound: true,
        receivedSignature: signature,
        expectedSignature: signature,
      }),
    ).toBe('ignore');
  });

  test('an unknown transaction is ignored', () => {
    expect(webhookAction({ body: paymentBody, transactionFound: false })).toBe('ignore');
  });

  test('an invalid signature rejects processing (test_processing_flows.py:86-94)', () => {
    expect(
      webhookAction({
        body: paymentBody,
        transactionFound: true,
        receivedSignature: 'invalid_signature',
        expectedSignature: signature,
      }),
    ).toBe('reject');
  });

  test('a valid signature processes the notification (test_processing_flows.py:60-68)', () => {
    expect(
      webhookAction({
        body: paymentBody,
        transactionFound: true,
        receivedSignature: signature,
        expectedSignature: signature,
      }),
    ).toBe('process');
  });

  test('a missing notify_type is ignored, where Odoo raises KeyError', () => {
    expect(webhookAction({ body: parseWebhookBody('{}'), transactionFound: true })).toBe('ignore');
  });

  test('handled notification types', () => {
    expect(isHandledWebhookEvent('payment')).toBe(true);
    expect(isHandledWebhookEvent('refund')).toBe(false);
    expect(isHandledWebhookEvent(undefined)).toBe(false);
  });
});
