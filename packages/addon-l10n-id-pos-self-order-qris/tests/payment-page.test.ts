import { describe, expect, test } from 'bun:test';

import {
  QRIS_RETRY_HINT,
  formatQrCountdown,
  qrCountdownDisplay,
  qrPaymentFailedPlan,
  qrTimerTick,
  showQrCode,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from static/src/payment/payment_page.js and payment_page.xml
// (Odoo 20 @ 67611077d3ee).
describe('showQrCode', () => {
  test('for kiosk QRIS only an existing QR is shown', () => {
    expect(showQrCode(true, null, true)).toBe(false);
    expect(showQrCode(true, '', true)).toBe(false);
    expect(showQrCode(true, 'data:image/png;base64,QR', false)).toBe(true);
  });

  test('every other method keeps the base getter', () => {
    expect(showQrCode(false, null, true)).toBe(true);
    expect(showQrCode(false, 'data:image/png;base64,QR', false)).toBe(false);
  });
});

describe('formatQrCountdown', () => {
  test('matches luxon Duration.toFormat("m:ss")', () => {
    const cases: readonly (readonly [number, string])[] = [
      [0, '0:00'],
      [5, '0:05'],
      [59, '0:59'],
      [60, '1:00'],
      [65, '1:05'],
      [600, '10:00'],
      [3600, '60:00'],
      [90.5, '1:30.5'],
    ];
    for (const [seconds, text] of cases) {
      expect(formatQrCountdown(seconds)).toBe(text);
    }
  });
});

describe('qrCountdownDisplay', () => {
  test('hidden without a countdown or after a payment error', () => {
    expect(qrCountdownDisplay(null, false)).toEqual({ kind: 'hidden' });
    expect(qrCountdownDisplay(5, true)).toEqual({ kind: 'hidden' });
  });

  test('remaining time while positive', () => {
    expect(qrCountdownDisplay(65, false)).toEqual({
      kind: 'remaining',
      text: 'Time remaining: 1:05',
    });
  });

  test('expired at zero', () => {
    expect(qrCountdownDisplay(0, false)).toEqual({ kind: 'expired', text: 'Payment expired' });
  });
});

describe('qrTimerTick', () => {
  test('rounds partial seconds up and never goes negative', () => {
    expect(qrTimerTick(1500, 0)).toEqual({ remaining: 2, stop: false });
    expect(qrTimerTick(500, 0)).toEqual({ remaining: 1, stop: false });
    expect(qrTimerTick(0, 0)).toEqual({ remaining: 0, stop: true });
    expect(qrTimerTick(-500, 0)).toEqual({ remaining: 0, stop: true });
  });
});

describe('qrPaymentFailedPlan', () => {
  test('clears the QR, stops polling and offers Retry with the reason as title', () => {
    expect(qrPaymentFailedPlan('Payment expired')).toEqual({
      clearQrCode: true,
      stopQrPayment: true,
      paymentError: true,
      notification: {
        message: 'If you have already paid, tap Retry and we will check your payment again.',
        title: 'Payment expired',
        type: 'danger',
      },
    });
    expect(QRIS_RETRY_HINT).toBe(
      'If you have already paid, tap Retry and we will check your payment again.',
    );
  });
});
