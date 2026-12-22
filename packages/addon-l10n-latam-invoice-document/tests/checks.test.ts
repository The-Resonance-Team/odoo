import { describe, expect, test } from 'bun:test';

import {
  checkInvoiceTypeDocumentType,
  checkPostedLatamDocuments,
  receiptPostError,
  type LatamMoveCheckFacts,
} from '@odoo/addon-l10n-latam-invoice-document';

function move(
  overrides: Partial<LatamMoveCheckFacts> & Pick<LatamMoveCheckFacts, 'id'>,
): LatamMoveCheckFacts {
  return {
    useDocuments: true,
    state: 'posted',
    documentTypeId: 1,
    documentNumber: 'FA 1',
    manualDocumentNumber: false,
    ...overrides,
  };
}

describe('account.move._check_l10n_latam_documents', () => {
  test('a posted documents move without a document type is an error', () => {
    // account_move.py:177-196; the id list is Python str(list).
    expect(
      checkPostedLatamDocuments([
        move({ id: 3, documentTypeId: null }),
        move({ id: 4, documentTypeId: null }),
      ]),
    ).toEqual({
      code: 'missing_document_type',
      message:
        'The journal require a document type but not document type has been selected on invoices [3, 4].',
      moveIds: [3, 4],
    });
  });

  test('a manual-number move without a number is an error', () => {
    // account_move.py:190-196
    expect(
      checkPostedLatamDocuments([
        move({ id: 5, documentNumber: null, manualDocumentNumber: true }),
      ]),
    ).toEqual({
      code: 'missing_document_number',
      message: 'Please set the document number on the following invoices [5].',
      moveIds: [5],
    });
  });

  test('a sequenced move without a number is not checked, and drafts are skipped', () => {
    // account_move.py:183-191: only manual numbers are required, only posted moves checked.
    expect(
      checkPostedLatamDocuments([
        move({ id: 6, documentNumber: null, manualDocumentNumber: false }),
      ]),
    ).toBeNull();
    expect(
      checkPostedLatamDocuments([
        move({ id: 7, state: 'draft', documentTypeId: null }),
        move({ id: 8, useDocuments: false, documentTypeId: null }),
      ]),
    ).toBeNull();
  });

  test('the document type error wins over the number error', () => {
    // account_move.py:184-196 raises the type error first.
    expect(
      checkPostedLatamDocuments([
        move({ id: 9, documentTypeId: null }),
        move({ id: 10, documentNumber: null, manualDocumentNumber: true }),
      ])?.code,
    ).toBe('missing_document_type');
  });
});

describe('account.move._check_invoice_type_document_type', () => {
  test('invoice and debit note types cannot be used on refunds', () => {
    // account_move.py:198-206
    for (const internalType of ['invoice', 'debit_note']) {
      for (const moveType of ['out_refund', 'in_refund']) {
        expect(checkInvoiceTypeDocumentType({ internalType, moveType })).toBe(
          `You can not use a ${internalType} document type with a refund invoice`,
        );
      }
    }
  });

  test('credit note types cannot be used on invoices, with Odoo wording', () => {
    // account_move.py:205-206 keeps "a invoice".
    for (const moveType of ['out_invoice', 'in_invoice']) {
      expect(checkInvoiceTypeDocumentType({ internalType: 'credit_note', moveType })).toBe(
        'You can not use a credit_note document type with a invoice',
      );
    }
  });

  test('compatible pairs and moves without an internal type pass', () => {
    expect(
      checkInvoiceTypeDocumentType({ internalType: 'invoice', moveType: 'out_invoice' }),
    ).toBeNull();
    expect(
      checkInvoiceTypeDocumentType({ internalType: 'credit_note', moveType: 'out_refund' }),
    ).toBeNull();
    expect(
      checkInvoiceTypeDocumentType({ internalType: 'all', moveType: 'out_refund' }),
    ).toBeNull();
    expect(checkInvoiceTypeDocumentType({ internalType: null, moveType: 'out_refund' })).toBeNull();
  });
});

describe('account.move._post receipt guard', () => {
  test('a documents receipt without a name is refused, message and trailing space preserved', () => {
    // account_move.py:171-175
    expect(receiptPostError({ useDocuments: true, moveType: 'in_receipt', name: null })).toBe(
      'We do not accept the usage of document types on receipts yet. ',
    );
    expect(receiptPostError({ useDocuments: true, moveType: 'out_receipt', name: '/' })).toBe(
      'We do not accept the usage of document types on receipts yet. ',
    );
  });

  test('a named receipt, another move type or a non-documents journal pass', () => {
    expect(
      receiptPostError({ useDocuments: true, moveType: 'in_receipt', name: 'FA 1' }),
    ).toBeNull();
    expect(
      receiptPostError({ useDocuments: true, moveType: 'out_invoice', name: null }),
    ).toBeNull();
    expect(
      receiptPostError({ useDocuments: false, moveType: 'in_receipt', name: null }),
    ).toBeNull();
  });
});
