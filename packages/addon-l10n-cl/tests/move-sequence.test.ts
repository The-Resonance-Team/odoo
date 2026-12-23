import { describe, expect, test } from 'bun:test';

import {
  formattedSequence,
  includeSii,
  invoiceReportName,
  isManualDocumentNumber,
  lastSequenceFilter,
  startingSequence,
} from '@odoo/addon-l10n-cl';

describe('formattedSequence and startingSequence (account_move.py:122-131)', () => {
  test('the document prefix plus a six-digit number', () => {
    expect(formattedSequence('FAC', 0)).toBe('FAC 000000');
    expect(formattedSequence('FAC', 123)).toBe('FAC 000123');
    expect(formattedSequence('FAC', 1234567)).toBe('FAC 1234567');
    expect(formattedSequence('BHE')).toBe('BHE 000000');
    // Python's %06d counts the sign in the width.
    expect(formattedSequence('FAC', -1)).toBe('FAC -00001');
  });

  test('the starting sequence needs documents, a CL company and a document type', () => {
    expect(
      startingSequence({
        useDocuments: true,
        fiscalCountryCode: 'CL',
        documentTypeDocCodePrefix: 'FAC',
      }),
    ).toBe('FAC 000000');
    expect(
      startingSequence({
        useDocuments: true,
        fiscalCountryCode: 'CL',
        documentTypeDocCodePrefix: null,
      }),
    ).toBeNull();
    expect(
      startingSequence({
        useDocuments: false,
        fiscalCountryCode: 'CL',
        documentTypeDocCodePrefix: 'FAC',
      }),
    ).toBeNull();
    expect(
      startingSequence({
        useDocuments: true,
        fiscalCountryCode: 'AR',
        documentTypeDocCodePrefix: 'FAC',
      }),
    ).toBeNull();
  });
});

describe('lastSequenceFilter (account_move.py:133-147)', () => {
  test('adds the document type, company and move-type filters', () => {
    expect(
      lastSequenceFilter({
        fiscalCountryCode: 'CL',
        useDocuments: true,
        documentTypeId: 12,
        companyId: 3,
        documentTypeIsVendor: true,
      }),
    ).toEqual({
      journalIdIsNotNull: true,
      documentTypeId: 12,
      companyId: 3,
      moveTypes: ['in_invoice', 'in_refund'],
    });
    expect(
      lastSequenceFilter({
        fiscalCountryCode: 'CL',
        useDocuments: true,
        documentTypeId: null,
        companyId: null,
        documentTypeIsVendor: false,
      }),
    ).toEqual({
      journalIdIsNotNull: true,
      documentTypeId: 0,
      companyId: false,
      moveTypes: ['out_invoice', 'out_refund'],
    });
  });

  test('the base condition is unchanged outside CL or without documents', () => {
    expect(
      lastSequenceFilter({
        fiscalCountryCode: 'AR',
        useDocuments: true,
        documentTypeId: 12,
        companyId: 3,
        documentTypeIsVendor: true,
      }),
    ).toBeNull();
    expect(
      lastSequenceFilter({
        fiscalCountryCode: 'CL',
        useDocuments: false,
        documentTypeId: 12,
        companyId: 3,
        documentTypeIsVendor: true,
      }),
    ).toBeNull();
  });
});

describe('invoiceReportName (account_move.py:149-159)', () => {
  const input = {
    useDocuments: true,
    fiscalCountryCode: 'CL',
    moveType: 'out_invoice',
    documentTypeCode: '33',
  };
  test('out invoices/refunds and the purchase invoice use the CL report', () => {
    expect(invoiceReportName(input)).toBe('l10n_cl.report_invoice_document');
    expect(invoiceReportName({ ...input, moveType: 'out_refund' })).toBe(
      'l10n_cl.report_invoice_document',
    );
    expect(invoiceReportName({ ...input, moveType: 'in_invoice', documentTypeCode: '46' })).toBe(
      'l10n_cl.report_invoice_document',
    );
    expect(
      invoiceReportName({ ...input, moveType: 'in_invoice', documentTypeCode: '33' }),
    ).toBeNull();
    expect(invoiceReportName({ ...input, fiscalCountryCode: 'AR' })).toBeNull();
    expect(invoiceReportName({ ...input, useDocuments: false })).toBeNull();
  });
});

describe('includeSii (account_move.py:181-183)', () => {
  test('receipts, exports and the exempt invoice show SII lines', () => {
    for (const code of ['39', '41', '110', '111', '112', '34']) expect(includeSii(code)).toBe(true);
    for (const code of ['33', '46', '61', '56', '35', '']) expect(includeSii(code)).toBe(false);
    expect(includeSii(null)).toBe(false);
  });
});

describe('isManualDocumentNumber (account_move.py:185-188)', () => {
  test('CL purchase journals are manual unless the document type is the vendor invoice', () => {
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'purchase',
        documentTypeIsVendor: false,
      }),
    ).toBe(true);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'purchase',
        documentTypeIsVendor: true,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'CL',
        journalType: 'sale',
        documentTypeIsVendor: false,
      }),
    ).toBe(false);
  });

  test('non-CL journals keep the base answer (purchase journals are manual)', () => {
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'AR',
        journalType: 'purchase',
        documentTypeIsVendor: false,
      }),
    ).toBe(true);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'AR',
        journalType: 'sale',
        documentTypeIsVendor: false,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        journalCountryCode: 'AR',
        journalType: 'sale',
        documentTypeIsVendor: false,
        baseResult: true,
      }),
    ).toBe(true);
  });
});
