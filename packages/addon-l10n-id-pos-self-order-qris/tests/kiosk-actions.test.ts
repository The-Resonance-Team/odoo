import { describe, expect, test } from 'bun:test';

import {
  KIOSK_QRIS_INVALID_METHOD_MESSAGE,
  KIOSK_QR_NO_OPEN_ORDER_MESSAGE,
  kioskQrCreatePayment,
  kioskQrPollPayment,
  type KioskOrder,
  type KioskQrPollDeps,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from models/pos_payment_method.py:143-199 (Odoo 20 @ 67611077d3ee).
const QRIS_METHOD = { paymentMethodType: 'bank_qr_code', qrCodeMethod: 'id_qr' };
const CASH_METHOD = { paymentMethodType: 'cash', qrCodeMethod: null };
const ORDER: KioskOrder = { id: 7, uuid: 'uuid-1', state: 'draft', amountTotal: 50_000 };

const mustNotRun = () => {
  throw new Error('must not run');
};

describe('kioskQrCreatePayment', () => {
  test('a non-QRIS method is rejected before any lookup', () => {
    expect(
      kioskQrCreatePayment(CASH_METHOD, 'uuid-1', {
        findOrder: mustNotRun,
        fetchStatus: mustNotRun,
        generate: mustNotRun,
      }),
    ).toEqual({ kind: 'invalid-method', message: KIOSK_QRIS_INVALID_METHOD_MESSAGE });
    expect(KIOSK_QRIS_INVALID_METHOD_MESSAGE).toBe(
      'This payment method does not use QRIS QR code payments.',
    );
  });

  test('a missing open order is reported', () => {
    expect(
      kioskQrCreatePayment(QRIS_METHOD, 'uuid-1', {
        findOrder: () => null,
        fetchStatus: mustNotRun,
        generate: mustNotRun,
      }),
    ).toEqual({ kind: 'order-not-found', message: KIOSK_QR_NO_OPEN_ORDER_MESSAGE });
  });

  test('a paid status settles instead of issuing a second QR', () => {
    expect(
      kioskQrCreatePayment(QRIS_METHOD, 'uuid-1', {
        findOrder: () => ORDER,
        fetchStatus: () => 'paid',
        generate: mustNotRun,
      }),
    ).toEqual({ kind: 'paid', order: ORDER });
  });

  test('pending and expired both generate a QR', () => {
    for (const status of ['pending', 'expired'] as const) {
      expect(
        kioskQrCreatePayment(QRIS_METHOD, 'uuid-1', {
          findOrder: () => ORDER,
          fetchStatus: () => status,
          generate: () => ({ qrContent: 'QR', expiresIn: 42 }),
        }),
      ).toEqual({ kind: 'qr', order: ORDER, qrContent: 'QR', expiresIn: 42 });
    }
  });

  test('an acquirer error propagates', () => {
    expect(() =>
      kioskQrCreatePayment(QRIS_METHOD, 'uuid-1', {
        findOrder: () => ORDER,
        fetchStatus: () => {
          throw new Error('acquirer down');
        },
        generate: mustNotRun,
      }),
    ).toThrow('acquirer down');
  });
});

describe('kioskQrPollPayment', () => {
  function deps(overrides: Partial<KioskQrPollDeps> = {}): KioskQrPollDeps {
    return {
      findOrder: () => ORDER,
      fetchStatus: () => 'pending',
      isRecoverableStatusError: () => false,
      ...overrides,
    };
  }

  test('a non-QRIS method is rejected before any lookup', () => {
    expect(kioskQrPollPayment(CASH_METHOD, 'uuid-1', deps({ findOrder: mustNotRun }))).toEqual({
      kind: 'invalid-method',
      message: KIOSK_QRIS_INVALID_METHOD_MESSAGE,
    });
  });

  test('a missing open order is reported', () => {
    expect(kioskQrPollPayment(QRIS_METHOD, 'uuid-1', deps({ findOrder: () => null }))).toEqual({
      kind: 'order-not-found',
      message: KIOSK_QR_NO_OPEN_ORDER_MESSAGE,
    });
  });

  test('a recoverable acquirer error becomes pending without settling', () => {
    const failure = new Error('acquirer down');
    expect(
      kioskQrPollPayment(
        QRIS_METHOD,
        'uuid-1',
        deps({
          fetchStatus: () => {
            throw failure;
          },
          isRecoverableStatusError: (error) => error === failure,
        }),
      ),
    ).toEqual({ kind: 'status', status: 'pending', settle: false, recoveredError: true });
  });

  test('an unrecoverable error propagates', () => {
    expect(() =>
      kioskQrPollPayment(
        QRIS_METHOD,
        'uuid-1',
        deps({
          fetchStatus: () => {
            throw new TypeError('bug');
          },
        }),
      ),
    ).toThrow('bug');
  });

  test('only a paid status settles', () => {
    expect(kioskQrPollPayment(QRIS_METHOD, 'uuid-1', deps({ fetchStatus: () => 'paid' }))).toEqual({
      kind: 'status',
      status: 'paid',
      settle: true,
      recoveredError: false,
    });
    for (const status of ['pending', 'expired'] as const) {
      expect(
        kioskQrPollPayment(QRIS_METHOD, 'uuid-1', deps({ fetchStatus: () => status })),
      ).toEqual({ kind: 'status', status, settle: false, recoveredError: false });
    }
  });
});
