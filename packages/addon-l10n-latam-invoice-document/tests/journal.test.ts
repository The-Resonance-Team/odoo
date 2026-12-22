import { describe, expect, test } from 'bun:test';

import {
  checkUseDocumentChange,
  computeDebitSequence,
  computeHasSequenceHoles,
  computeRefundSequence,
  journalCompanyUseDocuments,
  latamJournalTemplateValues,
  localizationUseDocuments,
  onchangeCompanyUseDocuments,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('res.company documents hook', () => {
  test('_localization_use_documents base answer is false', () => {
    // res_company.py:8-11: every localization overrides this hook.
    expect(localizationUseDocuments()).toBe(false);
  });
});

describe('account.journal documents decisions', () => {
  test('_compute_l10n_latam_company_use_documents mirrors the company hook', () => {
    // account_journal.py:16-19
    expect(journalCompanyUseDocuments(true)).toBe(true);
    expect(journalCompanyUseDocuments(false)).toBe(false);
  });

  test('_onchange_company only enables sale and purchase journals', () => {
    // account_journal.py:21-24
    expect(onchangeCompanyUseDocuments({ journalType: 'sale', companyUseDocuments: true })).toBe(
      true,
    );
    expect(
      onchangeCompanyUseDocuments({ journalType: 'purchase', companyUseDocuments: true }),
    ).toBe(true);
    for (const journalType of ['bank', 'cash', 'credit', 'general']) {
      expect(onchangeCompanyUseDocuments({ journalType, companyUseDocuments: true })).toBe(false);
    }
    expect(onchangeCompanyUseDocuments({ journalType: 'sale', companyUseDocuments: false })).toBe(
      false,
    );
  });

  test('_compute_has_sequence_holes is forced false on documents journals', () => {
    // account_journal.py:26-30; null means the base compute runs.
    expect(computeHasSequenceHoles(true)).toBe(false);
    expect(computeHasSequenceHoles(false)).toBeNull();
  });

  test('check_use_document refuses the change after a posted move', () => {
    // account_journal.py:32-37
    expect(checkUseDocumentChange(true)).toBe(
      'You can not modify the field "Use Documents?" if there are validated invoices in this journal!',
    );
    expect(checkUseDocumentChange(false)).toBeNull();
  });

  test('_compute_debit_sequence and _compute_refund_sequence are forced off', () => {
    // account_journal.py:39-51; null means the base compute runs.
    expect(computeDebitSequence(true)).toBe(false);
    expect(computeDebitSequence(false)).toBeNull();
    expect(computeRefundSequence(true)).toBe(false);
    expect(computeRefundSequence(false)).toBeNull();
  });
});

describe('account.chart.template LATAM journals', () => {
  test('_get_latam_document_account_journal enables sale and purchase documents', () => {
    // account_chart_template.py:9-16
    expect(latamJournalTemplateValues(true)).toEqual({
      sale: { l10n_latam_use_documents: true },
      purchase: { l10n_latam_use_documents: true },
    });
  });

  test('a company whose localization does not use documents contributes nothing', () => {
    expect(latamJournalTemplateValues(false)).toBeNull();
  });
});
