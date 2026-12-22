import { describe, expect, test } from 'bun:test';

import {
  documentsDomain,
  latamInternalTypes,
  selectMoveDocumentType,
  shouldComputeMoveDocumentType,
  shouldSearchAvailableDocumentTypes,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('account.move._get_l10n_latam_documents_domain', () => {
  test('internal types depend on the move type and the debit origin', () => {
    // account_move.py:208-218
    expect(latamInternalTypes({ moveType: 'out_invoice', hasDebitOrigin: false })).toEqual([
      'invoice',
      'debit_note',
      'all',
    ]);
    expect(latamInternalTypes({ moveType: 'in_invoice', hasDebitOrigin: false })).toEqual([
      'invoice',
      'debit_note',
      'all',
    ]);
    expect(latamInternalTypes({ moveType: 'out_refund', hasDebitOrigin: false })).toEqual([
      'credit_note',
      'all',
    ]);
    expect(latamInternalTypes({ moveType: 'in_refund', hasDebitOrigin: false })).toEqual([
      'credit_note',
      'all',
    ]);
    expect(latamInternalTypes({ moveType: 'entry', hasDebitOrigin: false })).toEqual(['all']);
    expect(latamInternalTypes({ moveType: 'out_invoice', hasDebitOrigin: true })).toEqual([
      'debit_note',
      'all',
    ]);
    expect(latamInternalTypes({ moveType: 'in_refund', hasDebitOrigin: true })).toEqual([
      'debit_note',
      'all',
    ]);
  });

  test('the domain filters the internal type and the company fiscal country', () => {
    // account_move.py:219
    expect(
      documentsDomain({
        moveType: 'out_invoice',
        hasDebitOrigin: false,
        companyFiscalCountryId: 42,
      }),
    ).toEqual([
      ['internal_type', 'in', ['invoice', 'debit_note', 'all']],
      ['country_id', '=', 42],
    ]);
    expect(
      documentsDomain({ moveType: 'entry', hasDebitOrigin: false, companyFiscalCountryId: null }),
    ).toEqual([
      ['internal_type', 'in', ['all']],
      ['country_id', '=', null],
    ]);
  });

  test('_compute_l10n_latam_available_document_types needs a journal, documents and a partner', () => {
    // account_move.py:221-225
    expect(
      shouldSearchAvailableDocumentTypes({
        hasJournal: true,
        useDocuments: true,
        hasPartner: true,
      }),
    ).toBe(true);
    expect(
      shouldSearchAvailableDocumentTypes({
        hasJournal: false,
        useDocuments: true,
        hasPartner: true,
      }),
    ).toBe(false);
    expect(
      shouldSearchAvailableDocumentTypes({
        hasJournal: true,
        useDocuments: false,
        hasPartner: true,
      }),
    ).toBe(false);
    expect(
      shouldSearchAvailableDocumentTypes({
        hasJournal: true,
        useDocuments: true,
        hasPartner: false,
      }),
    ).toBe(false);
  });
});

describe('account.move._compute_l10n_latam_document_type', () => {
  test('only drafts are computed; customer documents skip moves posted before', () => {
    // account_move.py:227-229
    expect(
      shouldComputeMoveDocumentType({
        state: 'draft',
        moveType: 'out_invoice',
        postedBefore: false,
      }),
    ).toBe(true);
    expect(
      shouldComputeMoveDocumentType({
        state: 'draft',
        moveType: 'out_invoice',
        postedBefore: true,
      }),
    ).toBe(false);
    expect(
      shouldComputeMoveDocumentType({
        state: 'draft',
        moveType: 'out_refund',
        postedBefore: true,
      }),
    ).toBe(false);
    expect(
      shouldComputeMoveDocumentType({
        state: 'draft',
        moveType: 'in_invoice',
        postedBefore: true,
      }),
    ).toBe(true);
    expect(
      shouldComputeMoveDocumentType({
        state: 'posted',
        moveType: 'in_invoice',
        postedBefore: false,
      }),
    ).toBe(false);
    expect(
      shouldComputeMoveDocumentType({ state: 'draft', moveType: 'entry', postedBefore: true }),
    ).toBe(true);
  });

  test('the current document type is kept while available, otherwise the first wins', () => {
    // account_move.py:229-234. l10n_pe/tests/test_l10n_latam_doc_types.py:76-77
    // shows the search order deciding the default (boleta 02 before invoice 01).
    const available = [
      { id: 2, internalType: 'invoice' as const },
      { id: 1, internalType: 'debit_note' as const },
    ];
    expect(selectMoveDocumentType({ available, currentId: null, hasDebitOrigin: false })).toBe(2);
    expect(selectMoveDocumentType({ available, currentId: 1, hasDebitOrigin: false })).toBe(1);
    expect(selectMoveDocumentType({ available, currentId: 9, hasDebitOrigin: false })).toBe(2);
    expect(
      selectMoveDocumentType({ available: [], currentId: null, hasDebitOrigin: false }),
    ).toBeNull();
  });

  test('a debit origin keeps only debit notes', () => {
    // account_move.py:231-232
    const available = [
      { id: 2, internalType: 'invoice' as const },
      { id: 1, internalType: 'debit_note' as const },
    ];
    expect(selectMoveDocumentType({ available, currentId: 2, hasDebitOrigin: true })).toBe(1);
    expect(
      selectMoveDocumentType({
        available: [{ id: 2, internalType: 'invoice' as const }],
        currentId: 2,
        hasDebitOrigin: true,
      }),
    ).toBeNull();
  });
});
