import { describe, expect, test } from 'bun:test';

import {
  decideBancontactWebhook,
  isBancontactPaymentFinalized,
  isBancontactWebhookStatus,
  isPaymentMethodConfiguredOnPos,
  isSupportedBancontactPaymentMethod,
  parsePositiveInt,
} from '../index';

const pm = {
  id: 5,
  paymentProvider: 'bancontact_pay',
  bancontactPpid: 'ppid',
  bancontactTestMode: true,
};
const config = { id: 1, paymentMethodIds: [5] };

describe('bancontact webhook decisions (Odoo controllers/webhook.py)', () => {
  test('helpers', () => {
    expect(parsePositiveInt('1')).toBe(1);
    expect(parsePositiveInt(2)).toBe(2);
    expect(parsePositiveInt('0')).toBeNull();
    expect(parsePositiveInt('x')).toBeNull();
    expect(isSupportedBancontactPaymentMethod(pm)).toBe(true);
    expect(isSupportedBancontactPaymentMethod({ id: 1, paymentProvider: 'adyen' })).toBe(false);
    expect(isPaymentMethodConfiguredOnPos(5, config)).toBe(true);
    expect(isPaymentMethodConfiguredOnPos(6, config)).toBe(false);
    expect(isBancontactWebhookStatus('SUCCEEDED')).toBe(true);
    expect(isBancontactWebhookStatus('PENDING')).toBe(false);
    expect(isBancontactPaymentFinalized({ paymentStatus: 'done', posOrderState: 'draft' })).toBe(
      true,
    );
    expect(
      isBancontactPaymentFinalized({ paymentStatus: 'waitingScan', posOrderState: 'paid' }),
    ).toBe(true);
    expect(
      isBancontactPaymentFinalized({ paymentStatus: 'waitingScan', posOrderState: 'draft' }),
    ).toBe(false);
  });

  test('rejects invalid payment method', () => {
    const d = decideBancontactWebhook({
      configId: 1,
      paymentMethodId: 99,
      paymentMethod: null,
      config,
      signatureValid: true,
      payload: { paymentId: 'x', status: 'SUCCEEDED' },
      existingPayment: null,
      logId: 'abc',
    });
    expect(d.kind).toBe('reject');
    if (d.kind === 'reject') {
      expect(d.status).toBe(400);
      expect(d.body).toBe('Invalid POS configuration');
    }
  });

  test('rejects invalid signature', () => {
    const d = decideBancontactWebhook({
      configId: 1,
      paymentMethodId: 5,
      paymentMethod: pm,
      config,
      signatureValid: false,
      signatureError: 'bad sig',
      payload: { paymentId: 'x', status: 'SUCCEEDED' },
      existingPayment: null,
      logId: 'abc',
    });
    expect(d).toMatchObject({ kind: 'reject', status: 403, body: 'Invalid signature' });
  });

  test('rejects method not configured on pos config', () => {
    const d = decideBancontactWebhook({
      configId: 1,
      paymentMethodId: 5,
      paymentMethod: pm,
      config: { id: 1, paymentMethodIds: [9] },
      signatureValid: true,
      payload: { paymentId: 'x', status: 'SUCCEEDED' },
      existingPayment: null,
      logId: 'abc',
    });
    expect(d).toMatchObject({ kind: 'reject', status: 400 });
  });

  test('ignores unsupported status', () => {
    const d = decideBancontactWebhook({
      configId: 1,
      paymentMethodId: 5,
      paymentMethod: pm,
      config,
      signatureValid: true,
      payload: { paymentId: 'p1', status: 'PENDING' },
      existingPayment: null,
      logId: 'abc',
    });
    expect(d).toMatchObject({ kind: 'ignore', status: 204 });
  });

  test('ignores already finalized payment', () => {
    const d = decideBancontactWebhook({
      configId: 1,
      paymentMethodId: 5,
      paymentMethod: pm,
      config,
      signatureValid: true,
      payload: { paymentId: 'p1', status: 'SUCCEEDED' },
      existingPayment: { paymentStatus: 'done', posOrderState: 'draft' },
      logId: 'abc',
    });
    expect(d).toMatchObject({ kind: 'ignore', status: 204 });
  });

  test('notifies for valid pending callback (including unknown payment)', () => {
    const d = decideBancontactWebhook({
      configId: '1',
      paymentMethodId: '5',
      paymentMethod: pm,
      config,
      signatureValid: true,
      payload: { paymentId: 'p1', status: 'SUCCEEDED' },
      existingPayment: null,
      logId: 'abc',
    });
    expect(d).toEqual({
      kind: 'notify',
      status: 200,
      notification: 'BANCONTACT_PAY_PAYMENTS_NOTIFICATION',
      payload: { bancontact_id: 'p1', bancontact_status: 'SUCCEEDED' },
      log: '[BANCONTACT] - abc webhook processed: paymentId=p1, status=SUCCEEDED',
    });
  });

  test('notifies for failed statuses when not finalized', () => {
    for (const status of ['AUTHORIZATION_FAILED', 'FAILED', 'EXPIRED', 'CANCELLED'] as const) {
      const d = decideBancontactWebhook({
        configId: 1,
        paymentMethodId: 5,
        paymentMethod: pm,
        config,
        signatureValid: true,
        payload: { paymentId: 'p', status },
        existingPayment: { paymentStatus: 'waitingScan', posOrderState: 'draft' },
        logId: 'id',
      });
      expect(d.kind).toBe('notify');
      if (d.kind === 'notify') expect(d.payload.bancontact_status).toBe(status);
    }
  });
});
