import { describe, expect, test } from 'bun:test';

import {
  computeHighestName,
  computeManualDocumentNumber,
  computeMoveDocumentNumber,
  computeMoveUseDocuments,
  computeNamePlaceholderPlan,
  inverseMoveDocumentNumber,
  isManualDocumentNumber,
  shouldResetMoveName,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('account.move document computes', () => {
  test('_compute_l10n_latam_use_documents follows the journal but not in_receipt', () => {
    // account_move.py:101-104. l10n_cl/tests/test_latam_document_type.py:108
    // asserts an out_invoice on a documents sale journal uses documents.
    expect(computeMoveUseDocuments({ journalUseDocuments: true, moveType: 'out_invoice' })).toBe(
      true,
    );
    expect(computeMoveUseDocuments({ journalUseDocuments: true, moveType: 'in_receipt' })).toBe(
      false,
    );
    expect(computeMoveUseDocuments({ journalUseDocuments: false, moveType: 'out_invoice' })).toBe(
      false,
    );
    expect(computeMoveUseDocuments({ journalUseDocuments: true, moveType: 'entry' })).toBe(true);
  });

  test('_is_manual_document_number is true only for purchase journals', () => {
    // account_move.py:98-99
    expect(isManualDocumentNumber('purchase')).toBe(true);
    for (const journalType of ['sale', 'bank', 'cash', 'general', null]) {
      expect(isManualDocumentNumber(journalType)).toBe(false);
    }
  });

  test('_compute_l10n_latam_manual_document_number needs a documents journal', () => {
    // account_move.py:89-96
    expect(
      computeManualDocumentNumber({
        hasJournal: true,
        useDocuments: true,
        journalType: 'purchase',
      }),
    ).toBe(true);
    expect(
      computeManualDocumentNumber({ hasJournal: true, useDocuments: true, journalType: 'sale' }),
    ).toBe(false);
    expect(
      computeManualDocumentNumber({
        hasJournal: false,
        useDocuments: true,
        journalType: 'purchase',
      }),
    ).toBe(false);
    expect(
      computeManualDocumentNumber({
        hasJournal: true,
        useDocuments: false,
        journalType: 'purchase',
      }),
    ).toBe(false);
  });

  test('_compute_l10n_latam_document_number strips the document type prefix', () => {
    // account_move.py:106-116
    expect(computeMoveDocumentNumber({ name: 'FA 0001-0000001', docCodePrefix: 'FA ' })).toBe(
      '0001-0000001',
    );
    expect(computeMoveDocumentNumber({ name: 'FA 0001-0000001', docCodePrefix: null })).toBe(
      'FA 0001-0000001',
    );
    // Python split(' ', 1)[-1] removes only the first space.
    expect(computeMoveDocumentNumber({ name: 'FA  0001', docCodePrefix: 'FA ' })).toBe(' 0001');
    expect(computeMoveDocumentNumber({ name: 'FA', docCodePrefix: 'FA ' })).toBe('FA');
    expect(computeMoveDocumentNumber({ name: '0001', docCodePrefix: '' })).toBe('0001');
    expect(computeMoveDocumentNumber({ name: '/', docCodePrefix: 'FA ' })).toBeNull();
    expect(computeMoveDocumentNumber({ name: null, docCodePrefix: 'FA ' })).toBeNull();
  });

  test('_inverse_l10n_latam_document_number builds the name from the prefix and number', () => {
    // account_move.py:118-129
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: null,
        docCodePrefix: 'FA ',
        documentNumber: '123',
      }),
    ).toBeNull();
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: 1,
        docCodePrefix: 'FA ',
        documentNumber: null,
      }),
    ).toEqual({ documentNumber: null, documentNumberChanged: false, name: null });
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: 1,
        docCodePrefix: 'FA ',
        documentNumber: '123',
      }),
    ).toEqual({ documentNumber: '123', documentNumberChanged: false, name: 'FA  123' });
    // Odoo's %s renders an unset prefix as False.
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: 1,
        docCodePrefix: null,
        documentNumber: '123',
      })?.name,
    ).toBe('False 123');
  });

  test('_inverse_l10n_latam_document_number honours skip and the localization formatter', () => {
    const uppercase = (number: string): string => number.toUpperCase();
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: 1,
        docCodePrefix: 'FA ',
        documentNumber: 'abc',
        skipFormat: true,
        format: uppercase,
      }),
    ).toEqual({ documentNumber: 'abc', documentNumberChanged: false, name: 'FA  abc' });
    expect(
      inverseMoveDocumentNumber({
        documentTypeId: 1,
        docCodePrefix: 'FA ',
        documentNumber: 'abc',
        format: uppercase,
      }),
    ).toEqual({ documentNumber: 'ABC', documentNumberChanged: true, name: 'FA  ABC' });
  });

  test('_onchange_l10n_latam_document_type_id resets only draft, unposted, sequenced moves', () => {
    // account_move.py:131-137
    const base = {
      useDocuments: true,
      documentTypeId: 1,
      manualDocumentNumber: false,
      state: 'draft',
      postedBefore: false,
    } as const;
    expect(shouldResetMoveName(base)).toBe(true);
    expect(shouldResetMoveName({ ...base, useDocuments: false })).toBe(false);
    expect(shouldResetMoveName({ ...base, documentTypeId: null })).toBe(false);
    expect(shouldResetMoveName({ ...base, manualDocumentNumber: true })).toBe(false);
    expect(shouldResetMoveName({ ...base, state: 'posted' })).toBe(false);
    expect(shouldResetMoveName({ ...base, postedBefore: true })).toBe(false);
  });

  test('_compute_name_placeholder hides the placeholder on documents moves', () => {
    // account_move.py:83-87; null delegates to the base compute.
    expect(computeNamePlaceholderPlan(true)).toBe(false);
    expect(computeNamePlaceholderPlan(false)).toBeNull();
  });

  test('_compute_highest_name is empty for manual-number moves', () => {
    // account_move.py:139-143; null delegates to the base compute.
    expect(computeHighestName(true)).toBe('');
    expect(computeHighestName(false)).toBeNull();
  });
});
