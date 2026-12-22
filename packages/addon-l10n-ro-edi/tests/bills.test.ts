import { describe, expect, test } from 'bun:test';

import { planReceivedBills } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_move.py:433-528.

describe('received bill matching (account_move.py:433-528)', () => {
  const message = (id: string, solicitare: string, answer: object) => ({
    id,
    idSolicitare: solicitare,
    answer,
  });

  test('an already imported index is skipped', () => {
    const plan = planReceivedBills(
      [
        message('M', '5020704741', {
          invoice: { sellerVat: 'X', amountTotal: '100', date: '2025-01-01' },
        }),
      ],
      [
        {
          id: 1,
          index: '5020704741',
          state: 'invoice_validated',
          partnerVat: 'X',
          amountTotal: 100,
          invoiceDate: '2025-01-01',
        },
      ],
    );
    expect(plan.indexedSimilarBillIndexes).toEqual(['5020704741']);
    expect(plan.matches).toEqual([{ messageId: 'M', match: { kind: 'skip-indexed' } }]);
  });

  test('a bill with the same VAT, amount and date is updated', () => {
    const plan = planReceivedBills(
      [
        message('M', 'NEW', {
          invoice: { sellerVat: '800', amountTotal: '1785.0', date: '2017-01-01' },
        }),
      ],
      [{ id: 2, partnerVat: '800', amountTotal: 1785, invoiceDate: '2017-01-01' }],
    );
    expect(plan.matches).toEqual([{ messageId: 'M', match: { kind: 'update', billId: 2 } }]);
  });

  test('a bill without a date is matched by the fallback key', () => {
    const plan = planReceivedBills(
      [
        message('M', 'NEW', {
          invoice: { sellerVat: '800', amountTotal: '1785.0', date: '2017-01-01' },
        }),
      ],
      [{ id: 3, partnerVat: '800', amountTotal: 1785, invoiceDate: null }],
    );
    expect(plan.matches).toEqual([{ messageId: 'M', match: { kind: 'update', billId: 3 } }]);
  });

  test('no similar bill means create', () => {
    const plan = planReceivedBills(
      [
        message('M', 'NEW', {
          invoice: { sellerVat: '800', amountTotal: '10', date: '2017-01-01' },
        }),
      ],
      [{ id: 4, partnerVat: '800', amountTotal: 10, invoiceDate: '2016-01-01' }],
    );
    expect(plan.similarBillIds).toEqual([]);
    expect(plan.matches).toEqual([{ messageId: 'M', match: { kind: 'create' } }]);
  });

  test('an errored answer is not matched', () => {
    const plan = planReceivedBills(
      [message('M', 'NEW', { error: 'bad' })],
      [{ id: 5, partnerVat: '800', amountTotal: 10, invoiceDate: null }],
    );
    expect(plan.matches).toEqual([{ messageId: 'M', match: { kind: 'message-error' } }]);
  });
});
