import { describe, expect, test } from 'bun:test';

import {
  KIOSK_QR_NO_OPEN_ORDER_MESSAGE,
  kioskQrExpiresIn,
  kioskQrFetchStatus,
  kioskQrOrderQuery,
  kioskQrTransactionQuery,
  type KioskQrTransaction,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from models/pos_payment_method.py:79-134 (Odoo 20 @ 67611077d3ee).
const NOW = new Date('2026-01-01T12:00:00.000Z');

function ago(seconds: number): Date {
  return new Date(NOW.getTime() - seconds * 1000);
}

function transaction(createdAt: Date, paid = false): KioskQrTransaction {
  return { createdAt, paid };
}

describe('kioskQrTransactionQuery', () => {
  test('searches this order and the truncated amount, newest first', () => {
    expect(kioskQrTransactionQuery('uuid-1', 12.9)).toEqual({
      domain: [
        { type: 'leaf', field: 'model', operator: '=', value: 'pos.order' },
        { type: 'leaf', field: 'model_id', operator: '=', value: 'uuid-1' },
        { type: 'leaf', field: 'qris_amount', operator: '=', value: 12 },
      ],
      order: 'qris_creation_datetime desc',
    });
  });

  test('int() truncates toward zero', () => {
    expect(kioskQrTransactionQuery('u', -12.9).domain[2].value).toBe(-12);
  });
});

describe('kioskQrOrderQuery', () => {
  test('looks up an open order by uuid within the method configs, limit 1', () => {
    expect(kioskQrOrderQuery('uuid-1', [5, 6])).toEqual({
      domain: [
        { type: 'leaf', field: 'uuid', operator: '=', value: 'uuid-1' },
        { type: 'leaf', field: 'config_id', operator: 'in', value: [5, 6] },
        { type: 'leaf', field: 'session_id.state', operator: '!=', value: 'closed' },
      ],
      limit: 1,
    });
  });

  test("the missing-order message is Odoo's source string", () => {
    expect(KIOSK_QR_NO_OPEN_ORDER_MESSAGE).toBe('No open order found for this payment.');
  });
});

describe('kioskQrExpiresIn', () => {
  test('no transaction means the full timeout', () => {
    expect(kioskQrExpiresIn(NOW, null)).toBe(180);
  });

  test('the age is truncated toward zero before subtracting', () => {
    expect(kioskQrExpiresIn(NOW, ago(0))).toBe(180);
    expect(kioskQrExpiresIn(NOW, ago(0.9))).toBe(180);
    expect(kioskQrExpiresIn(NOW, ago(10.5))).toBe(170);
    expect(kioskQrExpiresIn(NOW, ago(179.9))).toBe(1);
    expect(kioskQrExpiresIn(NOW, ago(180))).toBe(0);
    expect(kioskQrExpiresIn(NOW, ago(200))).toBe(0);
  });

  test('a future creation time gives the full timeout', () => {
    expect(kioskQrExpiresIn(NOW, ago(-0.5))).toBe(180);
  });
});

describe('kioskQrFetchStatus', () => {
  const neverFetches = () => {
    throw new Error('statuses must not be fetched');
  };

  test('no transaction is expired', () => {
    expect(kioskQrFetchStatus({ now: NOW, transactions: [], fetchStatuses: neverFetches })).toBe(
      'expired',
    );
  });

  test('any transaction already marked paid wins without an RPC', () => {
    expect(
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(500)), transaction(ago(1), true)],
        fetchStatuses: neverFetches,
      }),
    ).toBe('paid');
  });

  test('the acquirer aggregate can report paid', () => {
    expect(
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(1))],
        fetchStatuses: () => ({ paid: true }),
      }),
    ).toBe('paid');
  });

  test('exactly at the timeout is still pending, a moment later is expired', () => {
    const fetchStatuses = () => ({ paid: false });
    expect(
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(180))],
        fetchStatuses,
      }),
    ).toBe('pending');
    expect(
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(180.001))],
        fetchStatuses,
      }),
    ).toBe('expired');
  });

  test('the age is measured on the newest transaction (first row)', () => {
    expect(
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(181)), transaction(ago(1))],
        fetchStatuses: () => ({ paid: false }),
      }),
    ).toBe('expired');
  });

  test('an acquirer error propagates', () => {
    expect(() =>
      kioskQrFetchStatus({
        now: NOW,
        transactions: [transaction(ago(1))],
        fetchStatuses: () => {
          throw new Error('acquirer down');
        },
      }),
    ).toThrow('acquirer down');
  });
});
