import { describe, expect, test } from 'bun:test';

import {
  ID_QRIS_SUPPORTED_MODELS,
  idQrisAggregateStatuses,
  idQrisGcTimeLimit,
  idQrisInvoiceContext,
  idQrisIsGarbageCollectable,
  idQrisLatestTransaction,
  idQrisModelSupported,
  idQrisPaidMessage,
  idQrisProcessInvoices,
  idQrisUnpaidInvoiceDomain,
  idQrisUnsupportedModelMessage,
  QRIS_GC_AGE_SECONDS,
  type IdQrisTransactionRecord,
} from '@odoo/addon-l10n-id';

// Responses from l10n_id/tests/test_qris.py setUpClass.
const paidStatus = {
  qris_status: 'paid',
  qris_payment_customername: 'Zainal Arief',
  qris_payment_methodby: 'Sakuku',
};
const unpaidStatus = { qris_status: 'unpaid' };

function transaction(
  id: string,
  createdAt: string,
  overrides: Partial<IdQrisTransactionRecord> = {},
): IdQrisTransactionRecord {
  return {
    id,
    amount: 11000,
    createdAt: new Date(createdAt),
    content: `qris_content_${id}`,
    paid: false,
    ...overrides,
  };
}

describe('l10n_id QRIS transactions (qris_transaction.py, account_move.py)', () => {
  test('only account.move is a supported QRIS model', () => {
    expect(ID_QRIS_SUPPORTED_MODELS).toEqual(['account.move']);
    expect(idQrisModelSupported('account.move')).toBe(true);
    expect(idQrisModelSupported('pos.order')).toBe(false);
    expect(idQrisUnsupportedModelMessage('pos.order')).toBe(
      'QRIS capability is not extended to model pos.order yet!',
    );
  });

  test('finds the latest transaction by creation datetime', () => {
    const rows = [
      transaction('a', '2024-08-01T03:00:00Z'),
      transaction('b', '2024-08-01T03:00:15Z'),
      transaction('c', '2024-08-01T02:59:59Z'),
    ];
    expect(idQrisLatestTransaction(rows)?.id).toBe('b');
    expect(idQrisLatestTransaction([])).toBeNull();
    // A tie keeps the first input row (database order is unspecified for ties).
    const tie = [
      transaction('first', '2024-08-01T03:00:00Z'),
      transaction('second', '2024-08-01T03:00:00Z'),
    ];
    expect(idQrisLatestTransaction(tie)?.id).toBe('first');
  });

  test('aggregates statuses oldest-first and stops at the first paid one', () => {
    const rows = [
      transaction('new', '2024-08-01T04:00:00Z'),
      transaction('old', '2024-08-01T03:00:00Z'),
    ];
    const fetched: string[] = [];
    const result = idQrisAggregateStatuses(rows, (trx) => {
      fetched.push(trx.id);
      return trx.id === 'new' ? paidStatus : unpaidStatus;
    });
    expect(fetched).toEqual(['old', 'new']);
    expect(result).toEqual({
      paid: true,
      paidTransactionId: 'new',
      qrStatuses: [paidStatus],
    });
  });

  test('collects every unpaid status when none is paid', () => {
    const rows = [
      transaction('b', '2024-08-01T04:00:00Z'),
      transaction('a', '2024-08-01T03:00:00Z'),
    ];
    const result = idQrisAggregateStatuses(rows, () => unpaidStatus);
    expect(result).toEqual({
      paid: false,
      paidTransactionId: null,
      qrStatuses: [unpaidStatus, unpaidStatus],
    });
  });

  test('builds the payment note with and without customer details', () => {
    expect(idQrisPaidMessage(paidStatus)).toBe(
      'This invoice was paid by Zainal Arief using QRIS with the payment method Sakuku.',
    );
    expect(idQrisPaidMessage(unpaidStatus)).toBe('This invoice was paid using QRIS.');
    // Key presence, not truthiness: Odoo interpolates None.
    expect(
      idQrisPaidMessage({ qris_payment_customername: null, qris_payment_methodby: null }),
    ).toBe('This invoice was paid by None using QRIS with the payment method None.');
  });

  test('plans messages for paid invoices only', () => {
    const plan = idQrisProcessInvoices([
      { invoiceId: 1, paid: true, qrStatuses: [paidStatus] },
      { invoiceId: 2, paid: false, qrStatuses: [unpaidStatus] },
      { invoiceId: 3, paid: true, qrStatuses: [] },
    ]);
    expect(plan.paidInvoiceIds).toEqual([1, 3]);
    expect([...plan.messages]).toEqual([
      [1, 'This invoice was paid by Zainal Arief using QRIS with the payment method Sakuku.'],
      [3, 'This invoice was paid using QRIS.'],
    ]);
  });

  test('garbage-collects unpaid transactions older than 35 minutes', () => {
    const now = new Date('2024-02-27T05:15:00Z');
    expect(QRIS_GC_AGE_SECONDS).toBe(2100);
    expect(idQrisGcTimeLimit(now).toISOString()).toBe('2024-02-27T04:40:00.000Z');
    expect(
      idQrisIsGarbageCollectable({ createdAt: new Date('2024-02-27T04:40:00Z'), paid: false }, now),
    ).toBe(true);
    expect(
      idQrisIsGarbageCollectable({ createdAt: new Date('2024-02-27T04:40:01Z'), paid: false }, now),
    ).toBe(false);
    expect(
      idQrisIsGarbageCollectable({ createdAt: new Date('2024-02-27T04:00:00Z'), paid: true }, now),
    ).toBe(false);
  });

  test('builds the unpaid-invoice domain and the QR context', () => {
    expect(idQrisUnpaidInvoiceDomain()).toEqual([
      { field: 'payment_state', operator: '=', value: 'not_paid' },
      { field: 'l10n_id_qris_transaction_ids', operator: '!=', value: false },
    ]);
    expect(idQrisInvoiceContext(42)).toEqual({
      qris_model: 'account.move',
      qris_model_id: '42',
    });
    expect(idQrisInvoiceContext(42n).qris_model_id).toBe('42');
  });
});
