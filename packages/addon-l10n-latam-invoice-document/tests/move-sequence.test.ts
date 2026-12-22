import { describe, expect, test } from 'bun:test';

import {
  computeMadeSequenceGap,
  computeStartingSequence,
  deduceSequenceNumberReset,
  noAntiRegexContext,
  searchUseDocuments,
  shouldSetNextMadeSequenceGap,
  skipFormatDocumentNumber,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('account.move sequence decisions', () => {
  test('_deduce_sequence_number_reset is never for documents moves', () => {
    // account_move.py:145-149; null delegates to the base heuristic.
    expect(deduceSequenceNumberReset(true)).toBe('never');
    expect(deduceSequenceNumberReset(false)).toBeNull();
  });

  test('_get_last_sequence_domain disables the anti regex for documents', () => {
    // account_move.py:151-155: the Odoo context key is no_anti_regex.
    expect(noAntiRegexContext(true)).toBe(true);
    expect(noAntiRegexContext(false)).toBe(false);
  });

  test('_skip_format_document_number base hook skips nothing', () => {
    // account_move.py:157-160
    expect(skipFormatDocumentNumber()).toBe(false);
  });

  test('_get_starting_sequence uses the document type prefix and eight zeroes', () => {
    // account_move.py:162-169; null delegates to the base compute.
    // 'FA ' already ends with a space, so Odoo prints two.
    expect(
      computeStartingSequence({
        useDocuments: true,
        hasDocumentType: true,
        docCodePrefix: 'FA ',
      }),
    ).toBe('FA  00000000');
    expect(
      computeStartingSequence({ useDocuments: true, hasDocumentType: true, docCodePrefix: 'FA' }),
    ).toBe('FA 00000000');
    expect(
      computeStartingSequence({ useDocuments: true, hasDocumentType: false, docCodePrefix: 'FA ' }),
    ).toBe('');
    // Odoo's %s renders an unset prefix as False.
    expect(
      computeStartingSequence({ useDocuments: true, hasDocumentType: true, docCodePrefix: null }),
    ).toBe('False 00000000');
    expect(
      computeStartingSequence({ useDocuments: false, hasDocumentType: true, docCodePrefix: 'FA ' }),
    ).toBeNull();
  });

  test('_compute_made_sequence_gap is forced false for documents moves', () => {
    // account_move.py:236-240; null delegates to the base compute.
    expect(computeMadeSequenceGap(true)).toBe(false);
    expect(computeMadeSequenceGap(false)).toBeNull();
  });

  test('_set_next_made_sequence_gap only reaches non-documents moves', () => {
    // account_move.py:242-244
    expect(shouldSetNextMadeSequenceGap(true)).toBe(false);
    expect(shouldSetNextMadeSequenceGap(false)).toBe(true);
  });

  test('_search_l10n_latam_use_documents builds the domain only for = and !=', () => {
    // account_move.py:246-249; null is Odoo's NotImplemented.
    expect(searchUseDocuments('=', true)).toEqual([
      ['journal_id.l10n_latam_use_documents', '=', true],
      ['move_type', '!=', 'in_receipt'],
    ]);
    expect(searchUseDocuments('!=', false)).toEqual([
      ['journal_id.l10n_latam_use_documents', '!=', false],
      ['move_type', '!=', 'in_receipt'],
    ]);
    expect(searchUseDocuments('ilike', true)).toBeNull();
    expect(searchUseDocuments('in', [true])).toBeNull();
  });
});
