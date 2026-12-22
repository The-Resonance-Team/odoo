import { describe, expect, test } from 'bun:test';

import {
  computeBgDocumentNumber,
  computeBgDocumentType,
  isSaleDocument,
  type BgDocumentTypeInput,
} from '../index';

// Source: odoo-old/addons/l10n_bg_ledger/models/account_move.py (Odoo 20
// @ 67611077d3ee) and addons/account/models/account_move.py:7394-7401.
// The addon ships no tests, so the expected values are transcribed from the
// Python branches.
const journal = { customerInvoice: '01', creditNotes: '03', debitNotes: '02' };

function input(overrides: Partial<BgDocumentTypeInput> = {}): BgDocumentTypeInput {
  return {
    journal,
    moveType: 'out_invoice',
    debitOriginId: null,
    hasDebitOriginField: false,
    ...overrides,
  };
}

describe('isSaleDocument (account_move.py:7394-7401)', () => {
  test('customer invoices, refunds and optionally receipts are sale documents', () => {
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_refund')).toBe(true);
    expect(isSaleDocument('out_receipt')).toBe(false);
    expect(isSaleDocument('out_receipt', true)).toBe(true);
  });

  test('vendor documents and entries are never sale documents', () => {
    for (const moveType of ['in_invoice', 'in_refund', 'in_receipt', 'entry']) {
      expect(isSaleDocument(moveType)).toBe(false);
      expect(isSaleDocument(moveType, true)).toBe(false);
    }
  });
});

describe('computeBgDocumentType (account_move.py:39-48)', () => {
  test('no journal: nothing is assigned', () => {
    expect(computeBgDocumentType(input({ journal: null }))).toEqual({
      assigned: false,
      documentType: null,
    });
    expect(
      computeBgDocumentType(input({ journal: null, debitOriginId: 5, hasDebitOriginField: true })),
    ).toEqual({ assigned: false, documentType: null });
  });

  test('customer invoices and vendor bills take the journal customer-invoice type', () => {
    expect(computeBgDocumentType(input({ moveType: 'out_invoice' }))).toEqual({
      assigned: true,
      documentType: '01',
    });
    expect(computeBgDocumentType(input({ moveType: 'in_invoice' }))).toEqual({
      assigned: true,
      documentType: '01',
    });
  });

  test('customer and vendor credit notes take the journal credit-note type', () => {
    expect(computeBgDocumentType(input({ moveType: 'out_refund' }))).toEqual({
      assigned: true,
      documentType: '03',
    });
    expect(computeBgDocumentType(input({ moveType: 'in_refund' }))).toEqual({
      assigned: true,
      documentType: '03',
    });
  });

  test('other move types keep their current value', () => {
    for (const moveType of ['entry', 'out_receipt', 'in_receipt']) {
      expect(computeBgDocumentType(input({ moveType }))).toEqual({
        assigned: false,
        documentType: null,
      });
    }
  });

  test('a linked debit origin wins over the move type', () => {
    expect(
      computeBgDocumentType(
        input({ moveType: 'out_invoice', debitOriginId: 7, hasDebitOriginField: true }),
      ),
    ).toEqual({ assigned: true, documentType: '02' });
  });

  test('without the debit_origin_id field the debit origin is ignored', () => {
    // account_debit_note is not installed: 'debit_origin_id' is not in _fields.
    expect(
      computeBgDocumentType(
        input({ moveType: 'out_refund', debitOriginId: 7, hasDebitOriginField: false }),
      ),
    ).toEqual({ assigned: true, documentType: '03' });
  });

  test('the field present but unset falls through to the move type', () => {
    expect(
      computeBgDocumentType(
        input({ moveType: 'in_invoice', debitOriginId: null, hasDebitOriginField: true }),
      ),
    ).toEqual({ assigned: true, documentType: '01' });
  });

  test('an unset journal selection assigns Odoo false (null)', () => {
    expect(
      computeBgDocumentType(
        input({
          journal: { customerInvoice: null, creditNotes: null, debitNotes: null },
        }),
      ),
    ).toEqual({ assigned: true, documentType: null });
    expect(
      computeBgDocumentType(
        input({
          journal: { customerInvoice: '01', creditNotes: '03', debitNotes: null },
          debitOriginId: 7,
          hasDebitOriginField: true,
        }),
      ),
    ).toEqual({ assigned: true, documentType: null });
  });

  test('a custom journal selection is copied verbatim', () => {
    expect(
      computeBgDocumentType(
        input({ journal: { customerInvoice: '11', creditNotes: '13', debitNotes: '12' } }),
      ),
    ).toEqual({ assigned: true, documentType: '11' });
  });
});

describe('computeBgDocumentNumber (account_move.py:50-58)', () => {
  test('a draft has no document number, whatever its type or name', () => {
    expect(
      computeBgDocumentNumber({
        state: 'draft',
        moveType: 'out_invoice',
        name: 'INV/2026/0001',
        ref: 'PO-1',
      }),
    ).toBe('');
  });

  test('a sale document uses its name, receipts included', () => {
    expect(
      computeBgDocumentNumber({
        state: 'posted',
        moveType: 'out_invoice',
        name: 'INV/2026/0001',
        ref: 'PO-1',
      }),
    ).toBe('INV/2026/0001');
    expect(
      computeBgDocumentNumber({
        state: 'posted',
        moveType: 'out_refund',
        name: 'RINV/2026/0001',
        ref: 'PO-1',
      }),
    ).toBe('RINV/2026/0001');
    expect(
      computeBgDocumentNumber({
        state: 'posted',
        moveType: 'out_receipt',
        name: 'REC/2026/0001',
        ref: 'PO-1',
      }),
    ).toBe('REC/2026/0001');
  });

  test('everything else uses its reference', () => {
    for (const moveType of ['in_invoice', 'in_refund', 'in_receipt', 'entry']) {
      expect(
        computeBgDocumentNumber({
          state: 'posted',
          moveType,
          name: 'MISC/2026/0001',
          ref: 'VENDOR-42',
        }),
      ).toBe('VENDOR-42');
    }
  });

  test('a cancelled move is not a draft', () => {
    expect(
      computeBgDocumentNumber({
        state: 'cancel',
        moveType: 'out_invoice',
        name: 'INV/2026/0001',
        ref: 'PO-1',
      }),
    ).toBe('INV/2026/0001');
  });

  test('Odoo false name and ref stay null', () => {
    expect(
      computeBgDocumentNumber({
        state: 'posted',
        moveType: 'out_invoice',
        name: null,
        ref: 'PO-1',
      }),
    ).toBeNull();
    expect(
      computeBgDocumentNumber({
        state: 'posted',
        moveType: 'in_invoice',
        name: 'BILL/1',
        ref: null,
      }),
    ).toBeNull();
  });
});
