import { describe, expect, test } from 'bun:test';

import {
  KIOSK_PAYMENT_ACTION_PATH_PREFIX,
  QRIS_EXPIRED_MESSAGE,
  QRIS_TIMEOUT_MESSAGE,
  qrisCreateOutcome,
  qrisDeadline,
  qrisPollAfterCall,
  qrisPollAfterError,
  qrisPollBeforeCall,
  qrisRpcRequest,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from static/src/payment/payment_qris.js (Odoo 20 @ 67611077d3ee).
describe('qrisDeadline', () => {
  test('expires_in is converted from seconds', () => {
    expect(qrisDeadline(1000, 10)).toBe(11_000);
  });

  test('an undefined expires_in falls back to 180 s', () => {
    expect(qrisDeadline(1000, undefined)).toBe(181_000);
  });

  test('a zero expires_in is kept, not treated as missing', () => {
    expect(qrisDeadline(1000, 0)).toBe(1000);
  });
});

describe('qrisCreateOutcome', () => {
  test('a paid response settles and displays nothing', () => {
    expect(qrisCreateOutcome(1000, { paid: true, qr_content: 'QR', expires_in: 10 })).toEqual({
      kind: 'already-paid',
    });
  });

  test('a QR response keeps the content and records the deadline', () => {
    expect(qrisCreateOutcome(1000, { qr_content: 'QR', expires_in: 10 })).toEqual({
      kind: 'qr',
      qrContent: 'QR',
      deadline: 11_000,
    });
  });

  test('a missing expires_in uses the fallback and missing content stays undefined', () => {
    expect(qrisCreateOutcome(1000, {})).toEqual({
      kind: 'qr',
      qrContent: undefined,
      deadline: 181_000,
    });
  });
});

describe('qrisPollBeforeCall', () => {
  test('a stopped watcher ignores the tick even past the deadline', () => {
    expect(qrisPollBeforeCall({ watching: false, now: 2000, deadline: 1000 })).toEqual({
      type: 'ignore',
    });
  });

  test('strictly past the deadline fails with the timeout message', () => {
    expect(qrisPollBeforeCall({ watching: true, now: 1001, deadline: 1000 })).toEqual({
      type: 'fail',
      message: QRIS_TIMEOUT_MESSAGE,
    });
    expect(QRIS_TIMEOUT_MESSAGE).toBe('Payment timed out');
  });

  test('exactly at the deadline still calls, and before it too', () => {
    expect(qrisPollBeforeCall({ watching: true, now: 1000, deadline: 1000 })).toEqual({
      type: 'call',
    });
    expect(qrisPollBeforeCall({ watching: true, now: 999, deadline: 1000 })).toEqual({
      type: 'call',
    });
  });
});

describe('qrisPollAfterCall', () => {
  test('a stopped watcher ignores the in-flight answer', () => {
    expect(qrisPollAfterCall({ watching: false, status: 'paid' })).toEqual({ type: 'ignore' });
  });

  test('pending polls again', () => {
    expect(qrisPollAfterCall({ watching: true, status: 'pending' })).toEqual({
      type: 'reschedule',
    });
  });

  test('paid stops without a failure', () => {
    expect(qrisPollAfterCall({ watching: true, status: 'paid' })).toEqual({ type: 'stop' });
  });

  test('any other status fails as expired', () => {
    for (const status of ['expired', 'unknown']) {
      expect(qrisPollAfterCall({ watching: true, status })).toEqual({
        type: 'fail',
        message: QRIS_EXPIRED_MESSAGE,
      });
    }
    expect(QRIS_EXPIRED_MESSAGE).toBe('Payment expired');
  });
});

describe('qrisPollAfterError', () => {
  test('retries only while watching', () => {
    expect(qrisPollAfterError(true)).toEqual({ type: 'reschedule' });
    expect(qrisPollAfterError(false)).toEqual({ type: 'ignore' });
  });
});

describe('qrisRpcRequest', () => {
  test('builds the kiosk action path, payload and silent option', () => {
    expect(qrisRpcRequest('kiosk_qr_poll_payment', 'token-1', 3, 'uuid-1')).toEqual({
      path: '/kiosk/payment_method_action/kiosk_qr_poll_payment',
      params: {
        access_token: 'token-1',
        args: [[3], 'uuid-1'],
        kwargs: {},
      },
      options: { silent: true },
    });
    expect(KIOSK_PAYMENT_ACTION_PATH_PREFIX).toBe('/kiosk/payment_method_action/');
  });
});
