import { describe, expect, test } from 'bun:test';

import {
  kioskQrContext,
  kioskQrGenerate,
  type KioskQrBankSource,
  type KioskQrGenerateInput,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from models/pos_payment_method.py:49-77 (Odoo 20 @ 67611077d3ee).
// The bank QR helpers belong to the l10n_id parent and are stubbed here.
interface Currency {
  readonly name: string;
}

const IDR: Currency = { name: 'IDR' };
const NOW = new Date('2026-01-01T12:00:00.000Z');

function source(
  log: string[],
  overrides: {
    readonly error?: string | null;
    readonly checkError?: string | null;
    readonly qrContent?: string;
  } = {},
): KioskQrBankSource<Currency> {
  return {
    errorMessagesForQr(method, isOnline, currency) {
      log.push(`errors:${method}:${isOnline}:${currency.name}`);
      return overrides.error ?? null;
    },
    checkForQrCodeErrors(method, amount, currency, isOnline, free, structured) {
      log.push(`check:${method}:${amount}:${currency.name}:${isOnline}:${free}:${structured}`);
      return overrides.checkError ?? null;
    },
    getQrVals(context, method, amount, currency, isOnline, free, structured) {
      log.push(
        `qr:${context.qris_model}:${context.qris_model_id}:${context.qris_max_reuse_seconds}:` +
          `${method}:${amount}:${currency.name}:${isOnline}:${free}:${structured}`,
      );
      return overrides.qrContent ?? 'QR-CONTENT';
    },
  };
}

function input(
  overrides: Partial<KioskQrGenerateInput<Currency>> = {},
): KioskQrGenerateInput<Currency> {
  return {
    amountTotal: 50_000,
    currency: IDR,
    orderName: 'POS/0001',
    orderUuid: 'uuid-1',
    now: NOW,
    latestTransactionCreatedAt: () => null,
    ...overrides,
  };
}

describe('kioskQrContext', () => {
  test('carries the order uuid and the 150 s reuse window', () => {
    expect(kioskQrContext('uuid-1')).toEqual({
      qris_model: 'pos.order',
      qris_model_id: 'uuid-1',
      qris_max_reuse_seconds: 150,
    });
  });
});

describe('kioskQrGenerate', () => {
  test('the first bank error stops generation', () => {
    const log: string[] = [];
    const outcome = kioskQrGenerate(
      input({
        latestTransactionCreatedAt: () => {
          throw new Error('must not read');
        },
      }),
      {
        ...source(log, { error: 'bank is not Indonesian' }),
        checkForQrCodeErrors: () => {
          throw new Error('must not check');
        },
        getQrVals: () => {
          throw new Error('must not build');
        },
      },
    );
    expect(outcome).toEqual({ kind: 'error', message: 'bank is not Indonesian' });
    expect(log).toEqual(['errors:id_qr:false:IDR']);
  });

  test('the QR code error is checked after the bank error', () => {
    const log: string[] = [];
    const outcome = kioskQrGenerate(input(), {
      ...source(log, { checkError: 'The amount must be set to generate a QR code.' }),
      getQrVals: () => {
        throw new Error('must not build');
      },
    });
    expect(outcome).toEqual({
      kind: 'error',
      message: 'The amount must be set to generate a QR code.',
    });
    expect(log).toEqual(['errors:id_qr:false:IDR', 'check:id_qr:50000:IDR:false:POS/0001:']);
  });

  test('an empty error string is falsy and does not stop generation', () => {
    const outcome = kioskQrGenerate(input(), source([], { error: '', checkError: '' }));
    expect(outcome.kind).toBe('qr');
  });

  test('builds the QR with the kiosk context, then reads the remaining time', () => {
    const log: string[] = [];
    const outcome = kioskQrGenerate(
      input({
        latestTransactionCreatedAt: () => {
          log.push('latest');
          return new Date(NOW.getTime() - 10_500);
        },
      }),
      source(log, { qrContent: 'QR-CONTENT' }),
    );
    expect(outcome).toEqual({
      kind: 'qr',
      qrContent: 'QR-CONTENT',
      expiresIn: 170,
      context: {
        qris_model: 'pos.order',
        qris_model_id: 'uuid-1',
        qris_max_reuse_seconds: 150,
      },
    });
    expect(log).toEqual([
      'errors:id_qr:false:IDR',
      'check:id_qr:50000:IDR:false:POS/0001:',
      'qr:pos.order:uuid-1:150:id_qr:50000:IDR:false:POS/0001:',
      'latest',
    ]);
  });

  test('no transaction gives the full 180 s', () => {
    const outcome = kioskQrGenerate(input(), source([]));
    expect(outcome).toMatchObject({ kind: 'qr', expiresIn: 180 });
  });
});
