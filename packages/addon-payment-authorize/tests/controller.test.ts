import { describe, expect, test } from 'bun:test';

import {
  PaymentAuthorizeError,
  assertWebhookSignature,
  checkWebhookSignature,
  constantTimeEqual,
  parseWebhookSignatureHeader,
  planPaymentRequest,
  shouldHandleWebhook,
  webhookPaymentData,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/controllers/main.py
// Odoo tests: tests/test_processing_flows.py
//   test_webhook_notification_triggers_processing
//   test_webhook_notification_triggers_signature_check

describe('planPaymentRequest', () => {
  test('a tampered request errors', () => {
    expect(
      planPaymentRequest({
        accessTokenValid: false,
        transactionFound: true,
        responseContent: {},
      }),
    ).toEqual({ action: 'error', message: 'Received tampered payment request data.' });
  });

  test('an unknown transaction errors', () => {
    expect(
      planPaymentRequest({ accessTokenValid: true, transactionFound: false, responseContent: {} }),
    ).toEqual({ action: 'error', message: 'Transaction not found.' });
  });

  test('a valid request records the API response', () => {
    expect(
      planPaymentRequest({
        accessTokenValid: true,
        transactionFound: true,
        responseContent: { x_response_code: '1' },
      }),
    ).toEqual({ action: 'record', paymentData: { response: { x_response_code: '1' } } });
  });
});

describe('parseWebhookSignatureHeader', () => {
  test('takes the part after the first equals sign, upper-cased', () => {
    // test_webhook_notification_triggers_signature_check sends
    // "sha512=<signature>" and expects the signature itself.
    expect(parseWebhookSignatureHeader('sha512=abc123')).toBe('ABC123');
    expect(parseWebhookSignatureHeader('sha512=AbC=')).toBe('ABC=');
  });

  test('a missing header is no signature', () => {
    expect(parseWebhookSignatureHeader(null)).toBeNull();
    expect(parseWebhookSignatureHeader(undefined)).toBeNull();
    expect(parseWebhookSignatureHeader('')).toBeNull();
  });

  test('a header without a separator is null instead of raising', () => {
    // Odoo raises IndexError on split("=", 1)[1].
    expect(parseWebhookSignatureHeader('sha512')).toBeNull();
  });
});

describe('constantTimeEqual', () => {
  test('compares equal and different strings', () => {
    expect(constantTimeEqual('ABC', 'ABC')).toBe(true);
    expect(constantTimeEqual('ABC', 'ABD')).toBe(false);
    expect(constantTimeEqual('ABC', 'ABCD')).toBe(false);
    expect(constantTimeEqual('', '')).toBe(true);
  });
});

describe('checkWebhookSignature', () => {
  const signer = (key: string, body: string) => `${key}:${body}`;

  test('a matching signature is valid', () => {
    expect(
      checkWebhookSignature({
        header: 'sha512=KEY:BODY',
        signatureKey: 'KEY',
        body: 'BODY',
        signer,
      }),
    ).toEqual({ receivedSignature: 'KEY:BODY', expectedSignature: 'KEY:BODY', valid: true });
  });

  test('a missing or wrong signature is invalid', () => {
    expect(
      checkWebhookSignature({ header: null, signatureKey: 'KEY', body: 'BODY', signer }).valid,
    ).toBe(false);
    expect(
      checkWebhookSignature({ header: 'sha512=WRONG', signatureKey: 'KEY', body: 'BODY', signer })
        .valid,
    ).toBe(false);
  });

  test('the expected signature is upper-cased', () => {
    expect(
      checkWebhookSignature({
        header: 'sha512=lower',
        signatureKey: 'k',
        body: 'b',
        signer: () => 'lower',
      }).expectedSignature,
    ).toBe('LOWER');
  });
});

describe('assertWebhookSignature', () => {
  test('a missing signature raises the missing code', () => {
    try {
      assertWebhookSignature({
        receivedSignature: null,
        expectedSignature: 'ABC',
        valid: false,
      });
    } catch (error) {
      expect((error as PaymentAuthorizeError).code).toBe('webhook-signature-missing');
    }
  });

  test('an invalid signature raises the invalid code', () => {
    try {
      assertWebhookSignature({
        receivedSignature: 'ABC',
        expectedSignature: 'DEF',
        valid: false,
      });
    } catch (error) {
      expect((error as PaymentAuthorizeError).code).toBe('webhook-signature-invalid');
    }
  });

  test('a valid signature passes', () => {
    expect(() =>
      assertWebhookSignature({ receivedSignature: 'ABC', expectedSignature: 'ABC', valid: true }),
    ).not.toThrow();
  });
});

describe('shouldHandleWebhook', () => {
  test('a handled event from the provider webhook for a found transaction is processed', () => {
    expect(
      shouldHandleWebhook({
        eventType: 'net.authorize.payment.authcapture.created',
        webhookId: 'a1b2',
        providerWebhookId: 'a1b2',
        transactionFound: true,
      }),
    ).toBe(true);
  });

  test('an unhandled event, a missing transaction or another webhook is skipped', () => {
    const base = {
      eventType: 'net.authorize.payment.authcapture.created',
      webhookId: 'a1b2',
      providerWebhookId: 'a1b2',
      transactionFound: true,
    };
    expect(shouldHandleWebhook({ ...base, eventType: 'net.authorize.payment.unknown' })).toBe(
      false,
    );
    expect(shouldHandleWebhook({ ...base, transactionFound: false })).toBe(false);
    expect(shouldHandleWebhook({ ...base, providerWebhookId: 'other' })).toBe(false);
  });

  test('two missing webhook ids compare equal like Python None == None', () => {
    expect(
      shouldHandleWebhook({
        eventType: 'net.authorize.payment.authcapture.created',
        webhookId: undefined,
        providerWebhookId: null,
        transactionFound: true,
      }),
    ).toBe(true);
  });
});

describe('webhookPaymentData', () => {
  test('the webhook payload becomes a transaction API response', () => {
    expect(
      webhookPaymentData('net.authorize.payment.authcapture.created', {
        responseCode: 1,
        id: '60123456789',
        invoiceNumber: 'INV/1',
      }),
    ).toEqual({
      response: { x_response_code: '1', x_trans_id: '60123456789', x_type: 'auth_capture' },
    });
  });

  test('the response code is stringified like Python str', () => {
    expect(
      webhookPaymentData('net.authorize.payment.void.created', { responseCode: 4 })?.response
        .x_response_code,
    ).toBe('4');
    expect(
      webhookPaymentData('net.authorize.payment.void.created', {})?.response.x_response_code,
    ).toBe('None');
  });

  test('an unhandled event has no payment data', () => {
    expect(webhookPaymentData('net.authorize.payment.unknown', {})).toBeNull();
  });
});
