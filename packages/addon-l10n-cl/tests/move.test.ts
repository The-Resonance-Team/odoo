import { describe, expect, test } from 'bun:test';

import {
  displayTaxTotalsInCompanyCurrency,
  formattedSequence,
  includeSii,
  invoiceReportName,
  isManualDocumentNumber,
  moveTypesForDocumentType,
  onchangeJournalResetsDocumentType,
  siiTaxGroupIdsToExclude,
  startingSequence,
} from '@odoo/addon-l10n-cl';

describe('account.move helpers (l10n_cl/models/account_move.py)', () => {
  test('_l10n_cl_include_sii: receipts and export documents, plus code 34', () => {
    for (const code of ['39', '41', '110', '111', '112', '34']) expect(includeSii(code)).toBe(true);
    for (const code of ['33', '46', '61', '35', '', null]) expect(includeSii(code)).toBe(false);
  });

  test('_l10n_cl_get_formatted_sequence: prefix and 6-digit folio', () => {
    expect(formattedSequence('FAC')).toBe('FAC 000000');
    expect(formattedSequence('BEL', 5)).toBe('BEL 000005');
    expect(formattedSequence('N/C', 1234567)).toBe('N/C 1234567');
    // Python '%06d' % -1 is '-00001': the width includes the sign.
    expect(formattedSequence('FAC', -1)).toBe('FAC -00001');
  });

  test('_get_starting_sequence only applies with documents in a CL fiscal company', () => {
    expect(
      startingSequence({
        useDocuments: true,
        companyFiscalCountryCode: 'CL',
        docCodePrefix: 'FAC',
      }),
    ).toBe('FAC 000000');
    expect(
      startingSequence({ useDocuments: true, companyFiscalCountryCode: 'CL', docCodePrefix: null }),
    ).toBeNull();
    expect(
      startingSequence({
        useDocuments: false,
        companyFiscalCountryCode: 'CL',
        docCodePrefix: 'FAC',
      }),
    ).toBeNull();
    expect(
      startingSequence({
        useDocuments: true,
        companyFiscalCountryCode: 'PE',
        docCodePrefix: 'FAC',
      }),
    ).toBeNull();
  });

  test('_get_name_invoice_report selects the Chilean report for customer moves and code 46', () => {
    const cl = {
      useDocuments: true,
      companyFiscalCountryCode: 'CL',
      moveType: 'out_invoice',
      documentTypeCode: '33',
    };
    expect(invoiceReportName(cl)).toBe('l10n_cl.report_invoice_document');
    expect(invoiceReportName({ ...cl, moveType: 'out_refund' })).toBe(
      'l10n_cl.report_invoice_document',
    );
    expect(invoiceReportName({ ...cl, moveType: 'in_invoice', documentTypeCode: '46' })).toBe(
      'l10n_cl.report_invoice_document',
    );
    expect(invoiceReportName({ ...cl, moveType: 'in_invoice', documentTypeCode: '33' })).toBeNull();
    expect(invoiceReportName({ ...cl, companyFiscalCountryCode: 'PE' })).toBeNull();
    expect(invoiceReportName({ ...cl, useDocuments: false })).toBeNull();
  });

  test('_is_manual_document_number: CL purchase journals with non-vendor documents', () => {
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'purchase',
        docTypeIsVendor: false,
      }),
    ).toBe(true);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'purchase',
        docTypeIsVendor: true,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'sale',
        docTypeIsVendor: false,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'PE',
        journalType: 'purchase',
        docTypeIsVendor: false,
      }),
    ).toBeNull();
  });

  test('_l10n_cl_onchange_journal resets the document type only in a CL company', () => {
    expect(onchangeJournalResetsDocumentType('CL')).toBe(true);
    expect(onchangeJournalResetsDocumentType('PE')).toBe(false);
    expect(onchangeJournalResetsDocumentType(null)).toBe(false);
  });

  test('_get_last_sequence_domain move types by document type family', () => {
    expect(moveTypesForDocumentType(true)).toEqual(['in_invoice', 'in_refund']);
    expect(moveTypesForDocumentType(false)).toEqual(['out_invoice', 'out_refund']);
  });

  test('_l10n_cl_get_invoice_totals_for_report excludes the SII-code-14 groups present in the totals', () => {
    const groups = [
      { id: 1, l10nClSiiCode: 14 },
      { id: 2, l10nClSiiCode: 15 },
      { id: 3, l10nClSiiCode: 14 },
    ];
    expect(siiTaxGroupIdsToExclude(groups, [1, 2])).toEqual([1]);
    expect(siiTaxGroupIdsToExclude(groups, [1, 2, 3])).toEqual([1, 3]);
    expect(siiTaxGroupIdsToExclude(groups, [2])).toEqual([]);
    expect(siiTaxGroupIdsToExclude(groups, [])).toEqual([]);
  });

  test('_compute_tax_totals hides the company-currency recap on the Chilean report', () => {
    expect(displayTaxTotalsInCompanyCurrency('l10n_cl.report_invoice_document')).toBe(false);
    expect(displayTaxTotalsInCompanyCurrency('account.report_invoice')).toBe(true);
    expect(displayTaxTotalsInCompanyCurrency(null)).toBe(true);
  });
});
