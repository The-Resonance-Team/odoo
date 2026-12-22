import { describe, expect, test } from 'bun:test';

import {
  debitNoteDefaultValues,
  shouldRecomputeDebitDocumentType,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('account.debit.note LATAM extension', () => {
  test('create_debit post-processing runs only when the action has a res_id', () => {
    // wizards/account_debit_note.py:7-15; Python truthiness treats 0 as absent.
    expect(shouldRecomputeDebitDocumentType(5)).toBe(true);
    expect(shouldRecomputeDebitDocumentType(0)).toBe(false);
    expect(shouldRecomputeDebitDocumentType(null)).toBe(false);
  });

  test('_prepare_default_values clears the document type without mutating the base values', () => {
    // wizards/account_debit_note.py:17-21
    const base = { moveType: 'out_invoice', journalId: 3 };
    expect(debitNoteDefaultValues(base)).toEqual({
      moveType: 'out_invoice',
      journalId: 3,
      l10n_latam_document_type_id: false,
    });
    expect(base).toEqual({ moveType: 'out_invoice', journalId: 3 });
  });
});
