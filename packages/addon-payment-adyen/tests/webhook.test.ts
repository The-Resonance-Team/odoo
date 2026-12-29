import { describe, expect, test } from 'bun:test';

import {
  computeSignature,
  escapeSignatureValue,
  getWebhookResultCode,
  planUpdates,
  reshapeWebhookPaymentData,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/controllers/main.py:243-336.

describe('computeSignature', () => {
  // tests/common.py builds this payload from the payment defaults:
  // amount 1111.11 EUR, reference 'Test Transaction', hmac key '12345678'.
  const payload = {
    pspReference: '0123456789ABCDEF',
    originalReference: 'FEDCBA9876543210',
    merchantAccountCode: 'DuckSACom123',
    merchantReference: 'Test Transaction',
    amount: { value: 111111, currency: 'EUR' },
    eventCode: 'AUTHORISATION',
    success: 'true',
  };

  test('the Odoo test signature is reproduced', () => {
    // test_processing_flows.py test_compute_signature_returns_correct_signature.
    expect(computeSignature(payload, '12345678')).toBe(
      'VcoiMGe4ClMsMhLlgSOgZRZMBNqaVh1NfTTn+vAuXa8=',
    );
  });

  test('a different key gives a different signature', () => {
    expect(computeSignature(payload, '12345679')).not.toBe(computeSignature(payload, '12345678'));
  });

  test('missing optional fields sign as empty strings', () => {
    expect(computeSignature({ eventCode: 'AUTHORISATION' }, '12345678')).toBe(
      computeSignature(
        {
          pspReference: null,
          originalReference: undefined,
          merchantAccountCode: null,
          merchantReference: null,
          amount: null,
          eventCode: 'AUTHORISATION',
          success: null,
        },
        '12345678',
      ),
    );
  });

  test('a non-hex or odd-length HMAC key is rejected', () => {
    expect(() => computeSignature(payload, 'xyz')).toThrow();
    expect(() => computeSignature(payload, '123')).toThrow();
  });
});

describe('escapeSignatureValue', () => {
  test('escapes backslashes before colons', () => {
    expect(escapeSignatureValue('a:b\\c')).toBe('a\\:b\\\\c');
  });

  test('empty values and scalars stringify like Python', () => {
    expect(escapeSignatureValue(null)).toBe('');
    expect(escapeSignatureValue(undefined)).toBe('');
    expect(escapeSignatureValue(true)).toBe('True');
    expect(escapeSignatureValue(false)).toBe('False');
    expect(escapeSignatureValue(42)).toBe('42');
    expect(escapeSignatureValue('plain')).toBe('plain');
  });
});

describe('getWebhookResultCode', () => {
  test('a successful authorisation is Authorised', () => {
    expect(getWebhookResultCode('AUTHORISATION', true)).toBe('Authorised');
  });

  test('a failed authorisation is skipped', () => {
    expect(getWebhookResultCode('AUTHORISATION', false)).toBeNull();
  });

  test('cancellations are Cancelled or Error', () => {
    expect(getWebhookResultCode('CANCELLATION', true)).toBe('Cancelled');
    expect(getWebhookResultCode('CANCELLATION', false)).toBe('Error');
  });

  test('refunds and captures are Authorised or Error', () => {
    expect(getWebhookResultCode('REFUND', true)).toBe('Authorised');
    expect(getWebhookResultCode('REFUND', false)).toBe('Error');
    expect(getWebhookResultCode('CAPTURE', true)).toBe('Authorised');
    expect(getWebhookResultCode('CAPTURE', false)).toBe('Error');
  });

  test('a failed capture after success is Error, a failed one is skipped', () => {
    expect(getWebhookResultCode('CAPTURE_FAILED', true)).toBe('Error');
    expect(getWebhookResultCode('CAPTURE_FAILED', false)).toBeNull();
  });

  test('unsupported event codes are skipped', () => {
    expect(getWebhookResultCode('NOTIFICATION_OF_CHARGEBACK', true)).toBeNull();
  });
});

describe('reshapeWebhookPaymentData', () => {
  test('adds the result code and keeps the payload', () => {
    expect(
      reshapeWebhookPaymentData({
        eventCode: 'AUTHORISATION',
        success: 'true',
        pspReference: 'PSP',
      }),
    ).toEqual({
      eventCode: 'AUTHORISATION',
      success: 'true',
      pspReference: 'PSP',
      resultCode: 'Authorised',
    });
  });

  test('skipped notifications return null', () => {
    expect(reshapeWebhookPaymentData({ eventCode: 'AUTHORISATION', success: 'false' })).toBeNull();
  });

  test('a missing event code throws like the Python KeyError', () => {
    expect(() => reshapeWebhookPaymentData({ success: 'true' })).toThrow();
  });
});

describe('webhook notification outcomes', () => {
  // test_adyen.py test_webhook_notification_* chains the webhook reshape into
  // the transaction state decision.
  const outcome = (
    payload: Parameters<typeof reshapeWebhookPaymentData>[0],
    captureManually = false,
  ) => {
    const shaped = reshapeWebhookPaymentData(payload);
    if (!shaped) return null;
    return planUpdates({
      paymentData: shaped,
      reference: 'Test Transaction',
      captureManually,
      hasSourceTransaction: false,
    }).state;
  };

  test('a successful authorisation is done', () => {
    expect(outcome({ eventCode: 'AUTHORISATION', success: 'true' })).toBe('done');
  });

  test('manual capture authorizes the transaction', () => {
    expect(outcome({ eventCode: 'AUTHORISATION', success: 'true' }, true)).toBe('authorized');
  });

  test('a successful capture is done', () => {
    expect(outcome({ eventCode: 'CAPTURE', success: 'true' })).toBe('done');
  });

  test('a successful cancellation is cancelled', () => {
    expect(outcome({ eventCode: 'CANCELLATION', success: 'true' })).toBe('cancel');
  });

  test('a successful refund is done', () => {
    expect(outcome({ eventCode: 'REFUND', success: 'true' })).toBe('done');
  });

  test('a failed authorisation is skipped and leaves the state untouched', () => {
    expect(outcome({ eventCode: 'AUTHORISATION', success: 'false' })).toBeNull();
  });
});
