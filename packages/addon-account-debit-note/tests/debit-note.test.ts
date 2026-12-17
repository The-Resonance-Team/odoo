import { describe, expect, test } from 'bun:test';

import {
  buildDebitAction,
  checkDebitMoves,
  computeDebitJournalType,
  computeDebitMoveType,
  isInvoiceMoveType,
  isRefundMoveType,
  prepareDebitDefaultValues,
  type DebitOriginMove,
} from '@odoo/addon-account-debit-note';

// Source: odoo-old/addons/account_debit_note (Odoo 20 @ 67611077d3ee).
// Cases from tests/test_out_debit_note.py are cited where they are pure.
function move(overrides: Partial<DebitOriginMove> = {}): DebitOriginMove {
  return {
    id: 7,
    moveType: 'out_invoice',
    name: 'INV/2019/0001',
    date: '2019-01-15',
    journalId: 3,
    ...overrides,
  };
}

describe('account.move predicates', () => {
  test('is_refund', () => {
    expect(isRefundMoveType('out_refund')).toBe(true);
    expect(isRefundMoveType('in_refund')).toBe(true);
    expect(isRefundMoveType('out_invoice')).toBe(false);
  });

  test('is_invoice includes receipts only when asked', () => {
    expect(isInvoiceMoveType('out_invoice')).toBe(true);
    expect(isInvoiceMoveType('in_refund')).toBe(true);
    expect(isInvoiceMoveType('out_receipt')).toBe(false);
    expect(isInvoiceMoveType('out_receipt', true)).toBe(true);
    expect(isInvoiceMoveType('entry')).toBe(false);
  });
});

describe('default_get checks (wizard:31-41)', () => {
  const posted = { moveType: 'out_invoice', state: 'posted', hasDebitOrigin: false };

  test('only posted moves', () => {
    expect(checkDebitMoves([{ ...posted, state: 'draft' }])).toBe(
      'You can only debit posted moves.',
    );
  });

  test('a move already linked to a debit note', () => {
    expect(checkDebitMoves([{ ...posted, hasDebitOrigin: true }])).toBe(
      "You can't make a debit note for an invoice that is already linked to a debit note.",
    );
  });

  test('only invoice and refund types', () => {
    expect(checkDebitMoves([{ ...posted, moveType: 'entry' }])).toBe(
      'You can make a debit note only for a Customer Invoice, a Customer Credit Note, a Vendor Bill or a Vendor Credit Note.',
    );
  });

  test('the checks run in Odoo order', () => {
    expect(checkDebitMoves([{ moveType: 'entry', state: 'draft', hasDebitOrigin: true }])).toBe(
      'You can only debit posted moves.',
    );
  });

  test('a valid selection passes', () => {
    expect(
      checkDebitMoves([posted, { moveType: 'in_refund', state: 'posted', hasDebitOrigin: false }]),
    ).toBeNull();
  });
});

describe('_compute_from_moves and _compute_journal_type (wizard:43-52)', () => {
  test('a shared move type, or null when they differ', () => {
    expect(computeDebitMoveType(['out_invoice'])).toBe('out_invoice');
    expect(computeDebitMoveType(['out_invoice', 'out_invoice'])).toBe('out_invoice');
    expect(computeDebitMoveType(['out_invoice', 'in_invoice'])).toBeNull();
  });

  test('an empty selection is null (Odoo would raise IndexError)', () => {
    expect(computeDebitMoveType([])).toBeNull();
  });

  test('purchase for vendor bills and refunds, sale otherwise', () => {
    expect(computeDebitJournalType('in_invoice')).toBe('purchase');
    expect(computeDebitJournalType('in_refund')).toBe('purchase');
    expect(computeDebitJournalType('out_invoice')).toBe('sale');
    expect(computeDebitJournalType('out_refund')).toBe('sale');
    expect(computeDebitJournalType(null)).toBe('sale');
  });
});

describe('_prepare_default_values (wizard:54-70)', () => {
  const options = {
    date: '2019-02-01',
    reason: 'no reason',
    journalId: null,
    copyLines: true,
  };

  test('a customer invoice copies its lines (test file:12-29)', () => {
    expect(prepareDebitDefaultValues(move(), options)).toEqual({
      ref: 'INV/2019/0001, no reason',
      date: '2019-02-01',
      invoiceDate: '2019-02-01',
      journalId: 3,
      invoicePaymentTermId: null,
      debitOriginId: 7,
      moveType: 'out_invoice',
      lineIds: null,
    });
  });

  test('a vendor refund becomes a vendor bill and never copies lines (test file:31-50)', () => {
    expect(
      prepareDebitDefaultValues(move({ moveType: 'in_refund', name: 'RINV/1' }), {
        ...options,
        copyLines: true,
      }),
    ).toEqual({
      ref: 'RINV/1, no reason',
      date: '2019-02-01',
      invoiceDate: '2019-02-01',
      journalId: 3,
      invoicePaymentTermId: null,
      debitOriginId: 7,
      moveType: 'in_invoice',
      lineIds: [5, 0, 0],
    });
  });

  test('without copy_lines a bill clears its lines', () => {
    expect(
      prepareDebitDefaultValues(move({ moveType: 'in_invoice' }), { ...options, copyLines: false })
        .lineIds,
    ).toEqual([5, 0, 0]);
  });

  test('the wizard date falls back to the move date', () => {
    const values = prepareDebitDefaultValues(move(), { ...options, date: null });
    expect(values.date).toBe('2019-01-15');
    expect(values.invoiceDate).toBe('2019-01-15');
  });

  test('a non-invoice has no invoice date', () => {
    expect(prepareDebitDefaultValues(move({ moveType: 'entry' }), options).invoiceDate).toBeNull();
  });

  test('a specific journal wins over the move journal', () => {
    expect(prepareDebitDefaultValues(move(), { ...options, journalId: 9 }).journalId).toBe(9);
  });

  test('no reason keeps the move name; a missing name renders False like Python', () => {
    expect(prepareDebitDefaultValues(move(), { ...options, reason: null }).ref).toBe(
      'INV/2019/0001',
    );
    expect(prepareDebitDefaultValues(move({ name: null }), options).ref).toBe('False, no reason');
  });
});

describe('create_debit action (wizard:72-96)', () => {
  test('one move opens the form', () => {
    expect(buildDebitAction({ newMoveIds: [5], defaultMoveType: 'out_invoice' })).toEqual({
      name: 'Debit Notes',
      type: 'ir.actions.act_window',
      resModel: 'account.move',
      context: { defaultMoveType: 'out_invoice' },
      viewMode: 'form',
      resId: 5,
    });
  });

  test('several moves open a filtered list', () => {
    expect(buildDebitAction({ newMoveIds: [5, 6], defaultMoveType: null })).toEqual({
      name: 'Debit Notes',
      type: 'ir.actions.act_window',
      resModel: 'account.move',
      context: { defaultMoveType: null },
      viewMode: 'list,form',
      domain: [['id', 'in', [5, 6]]],
    });
  });
});
