import { describe, expect, test } from 'bun:test';

import {
  bancontactForceCancelPatch,
  bancontactForceDonePatch,
  bancontactHandlePaymentResponse,
  checkBancontactOrderPayment,
  decideBancontactNotification,
  getBancontactCancelForceDecision,
  getBancontactErrorMessage,
  shouldCreateBancontactPayment,
  shouldDisplayQrForUsage,
} from '../index';

describe('POS bancontact frontend decisions (Odoo static/src/app)', () => {
  test('sendPaymentRequest create/display decisions', () => {
    expect(
      shouldCreateBancontactPayment({ bancontactId: null, qrCode: null, paymentStatus: 'waiting' }),
    ).toBe(true);
    expect(
      shouldCreateBancontactPayment({
        bancontactId: 'id',
        qrCode: 'qr',
        paymentStatus: 'waitingScan',
      }),
    ).toBe(false);
    expect(
      shouldCreateBancontactPayment({ bancontactId: 'id', qrCode: 'qr', paymentStatus: 'retry' }),
    ).toBe(true);
    expect(shouldDisplayQrForUsage('display')).toBe(true);
    expect(shouldDisplayQrForUsage('sticker')).toBe(false);
  });

  test('checkOrder enforces amount and sticker exclusivity', () => {
    const baseLines = [
      {
        uuid: 'a',
        paymentMethodId: 5,
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'sticker',
        isProcessing: true,
      },
    ];
    expect(
      checkBancontactOrderPayment({
        usage: 'display',
        amount: 0,
        orderPaymentLines: [],
        paymentMethodId: 4,
      }).status,
    ).toBe(false);
    expect(
      checkBancontactOrderPayment({
        usage: 'display',
        amount: 10,
        orderPaymentLines: [],
        paymentMethodId: 4,
      }),
    ).toEqual({ status: true, message: '' });
    expect(
      checkBancontactOrderPayment({
        usage: 'sticker',
        amount: 10,
        orderPaymentLines: baseLines,
        paymentMethodId: 5,
      }).message,
    ).toBe('This sticker is already processing another payment.');
    expect(
      checkBancontactOrderPayment({
        usage: 'sticker',
        amount: 10,
        orderPaymentLines: baseLines,
        paymentMethodId: 5,
        currentLineUuid: 'a',
      }).status,
    ).toBe(true);
  });

  test('payment response and force patches', () => {
    expect(bancontactHandlePaymentResponse(true)).toEqual({
      nextStatus: 'waitingScan',
      shouldMarkDone: false,
    });
    expect(bancontactHandlePaymentResponse(false)).toEqual({
      nextStatus: 'retry',
      shouldMarkDone: false,
    });
    expect(bancontactForceDonePatch({ paymentProvider: 'bancontact_pay' })).toEqual({
      qrCode: null,
    });
    expect(bancontactForceDonePatch({ paymentProvider: 'cash' })).toBeNull();
    expect(bancontactForceCancelPatch({ paymentProvider: 'bancontact_pay' })).toEqual({
      bancontactId: null,
      qrCode: null,
    });
  });

  test('cancel force decision', () => {
    expect(getBancontactCancelForceDecision('oops (ERR: 422) details').askForceCancel).toBe(true);
    expect(getBancontactCancelForceDecision('oops (ERR: 422) details').knownBlockingError).toBe(
      true,
    );
    expect(getBancontactCancelForceDecision('network').askForceCancel).toBe(false);
  });

  test('notification decisions', () => {
    expect(
      decideBancontactNotification({
        notification: { bancontactId: 'x', bancontactStatus: 'SUCCEEDED' },
        paymentLine: null,
      }),
    ).toEqual({ kind: 'ignore' });

    const base = {
      uuid: 'l1',
      paymentStatus: 'waitingScan',
      isDone: false,
      orderIsFinalized: false,
      orderIsCurrent: true,
      orderName: 'Order 1',
      orderToBeValidated: false,
      selectedPaymentLineUuid: 'l1',
      qrCodePaymentLineUuid: 'l1',
    };

    const success = decideBancontactNotification({
      notification: { bancontactId: 'x', bancontactStatus: 'SUCCEEDED' },
      paymentLine: base,
    });
    expect(success).toMatchObject({
      kind: 'succeeded',
      closeQr: true,
      notify: null,
      shouldAutoValidate: true,
    });

    const successOtherOrder = decideBancontactNotification({
      notification: { bancontactId: 'x', bancontactStatus: 'SUCCEEDED' },
      paymentLine: { ...base, orderIsCurrent: false, orderToBeValidated: true },
    });
    expect(successOtherOrder.kind).toBe('succeeded');
    if (successOtherOrder.kind === 'succeeded') {
      expect(successOtherOrder.notify).toContain('fully paid');
      expect(successOtherOrder.shouldAutoValidate).toBe(false);
    }

    const failed = decideBancontactNotification({
      notification: { bancontactId: 'x', bancontactStatus: 'EXPIRED' },
      paymentLine: base,
    });
    expect(failed).toMatchObject({ kind: 'failed', closeQr: true });
    if (failed.kind === 'failed') {
      expect(failed.notify).toBe('Payment expired');
      expect(failed.paymentPatch).toEqual({
        paymentStatus: 'retry',
        bancontactId: null,
        qrCode: null,
      });
    }

    expect(
      decideBancontactNotification({
        notification: { bancontactId: 'x', bancontactStatus: 'EXPIRED' },
        paymentLine: { ...base, paymentStatus: 'retry' },
      }),
    ).toEqual({ kind: 'ignore' });
  });

  test('error messages', () => {
    expect(getBancontactErrorMessage('CANCELLED', false, 'O1')).toBe(
      'A payment for order O1 was cancelled.',
    );
    expect(getBancontactErrorMessage('AUTHORIZATION_FAILED', true, 'O1')).toBe('Payment failed');
  });
});
