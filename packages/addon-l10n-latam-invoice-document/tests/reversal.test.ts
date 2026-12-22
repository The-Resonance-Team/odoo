import { describe, expect, test } from 'bun:test';

import {
  latamInternalTypes,
  onchangeReversalDocumentNumber,
  reversalDefaultValues,
  reversalDocumentsInfo,
  reversalManualDocumentNumber,
  reverseTypeMap,
  selectMoveDocumentType,
  selectReversalDocumentType,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('account.move.reversal._reverse_type_map', () => {
  test('maps each move type to the reversal type', () => {
    // wizards/account_move_reversal.py:28-38
    expect(reverseTypeMap('entry')).toBe('entry');
    expect(reverseTypeMap('out_invoice')).toBe('out_refund');
    expect(reverseTypeMap('in_invoice')).toBe('in_refund');
    expect(reverseTypeMap('in_refund')).toBe('in_invoice');
    expect(reverseTypeMap('out_receipt')).toBe('in_receipt');
    expect(reverseTypeMap('in_receipt')).toBe('out_receipt');
    // The map has no out_refund entry and no fallback.
    expect(reverseTypeMap('out_refund')).toBeNull();
    expect(reverseTypeMap('unknown')).toBeNull();
  });
});

describe('account.move.reversal document selection', () => {
  test('_compute_document_type keeps an available type and falls back to the first', () => {
    // account_move_reversal.py:40-46
    expect(selectReversalDocumentType({ currentId: 7, availableIds: [7, 8] })).toBe(7);
    expect(selectReversalDocumentType({ currentId: 9, availableIds: [7, 8] })).toBe(7);
    expect(selectReversalDocumentType({ currentId: null, availableIds: [7, 8] })).toBe(7);
    expect(selectReversalDocumentType({ currentId: 7, availableIds: [] })).toBeNull();
  });

  test('a customer invoice reversal takes the first credit note (l10n_uy test_doc_types.py:37-51)', () => {
    const moveType = reverseTypeMap('out_invoice');
    expect(moveType).toBe('out_refund');
    expect(latamInternalTypes({ moveType: moveType!, hasDebitOrigin: false })).toEqual([
      'credit_note',
      'all',
    ]);
    expect(
      selectMoveDocumentType({
        available: [
          { id: 122, internalType: 'credit_note' },
          { id: 222, internalType: 'credit_note' },
        ],
        currentId: null,
        hasDebitOrigin: false,
      }),
    ).toBe(122);
  });
});

describe('account.move.reversal._compute_documents_info', () => {
  test('a single move follows its journal and builds the refund info', () => {
    // account_move_reversal.py:48-68
    expect(
      reversalDocumentsInfo({ moveCount: 1, documentsMoveNames: [], journalUseDocuments: true }),
    ).toEqual({ useDocuments: true, error: null, needsRefundDocumentTypes: true });
    expect(
      reversalDocumentsInfo({ moveCount: 1, documentsMoveNames: [], journalUseDocuments: false }),
    ).toEqual({ useDocuments: false, error: null, needsRefundDocumentTypes: false });
  });

  test('several documents moves are refused with Odoo message and names', () => {
    // account_move_reversal.py:53-56
    expect(
      reversalDocumentsInfo({
        moveCount: 2,
        documentsMoveNames: ['FA 1', 'NC 2'],
        journalUseDocuments: true,
      }),
    ).toEqual({
      useDocuments: false,
      error:
        'You can only reverse documents with legal invoicing documents from Latin America one at a time.\nProblematic documents: FA 1, NC 2',
      needsRefundDocumentTypes: false,
    });
  });

  test('several non-documents moves are allowed and leave the flags false', () => {
    // The else branch is skipped for more than one move.
    expect(
      reversalDocumentsInfo({ moveCount: 3, documentsMoveNames: [], journalUseDocuments: true }),
    ).toEqual({ useDocuments: false, error: null, needsRefundDocumentTypes: false });
  });
});

describe('account.move.reversal values', () => {
  test('_prepare_default_reversal adds the wizard document type and number', () => {
    // account_move_reversal.py:70-78
    expect(reversalDefaultValues({ documentTypeId: 4, documentNumber: 'FA 0001' })).toEqual({
      l10n_latam_document_type_id: 4,
      l10n_latam_document_number: 'FA 0001',
    });
    expect(reversalDefaultValues({ documentTypeId: null, documentNumber: null })).toEqual({
      l10n_latam_document_type_id: null,
      l10n_latam_document_number: null,
    });
  });

  test('_compute_l10n_latam_manual_document_number is true for a purchase documents journal', () => {
    // account_move_reversal.py:16-26 delegating to _is_manual_document_number.
    expect(
      reversalManualDocumentNumber({
        hasJournal: true,
        journalUseDocuments: true,
        journalType: 'purchase',
      }),
    ).toBe(true);
    expect(
      reversalManualDocumentNumber({
        hasJournal: true,
        journalUseDocuments: true,
        journalType: 'sale',
      }),
    ).toBe(false);
    expect(
      reversalManualDocumentNumber({
        hasJournal: false,
        journalUseDocuments: true,
        journalType: 'purchase',
      }),
    ).toBe(false);
    expect(
      reversalManualDocumentNumber({
        hasJournal: true,
        journalUseDocuments: false,
        journalType: 'purchase',
      }),
    ).toBe(false);
  });

  test('_onchange_l10n_latam_document_number formats through the selected type', () => {
    // account_move_reversal.py:80-87
    expect(onchangeReversalDocumentNumber({ documentTypeId: 1, documentNumber: '0001' })).toBe(
      '0001',
    );
    expect(
      onchangeReversalDocumentNumber({
        documentTypeId: 1,
        documentNumber: 'abc',
        format: (number) => number.toUpperCase(),
      }),
    ).toBe('ABC');
    expect(onchangeReversalDocumentNumber({ documentTypeId: null, documentNumber: 'abc' })).toBe(
      'abc',
    );
    expect(onchangeReversalDocumentNumber({ documentTypeId: 1, documentNumber: null })).toBeNull();
  });
});
