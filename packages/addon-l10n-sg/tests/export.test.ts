import { describe, expect, test } from 'bun:test';

import {
  SG_INVOICE_REPORT,
  SG_PEPPOL_DOCUMENT_TYPES,
  sgInvoiceReportName,
  sgPeppolDocumentTypes,
} from '@odoo/addon-l10n-sg';

const INVOICE_URN =
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0::2.1';
const CREDIT_NOTE_URN =
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0::2.1';

describe('invoice report selection (l10n_sg account_move.py:18-23)', () => {
  test('a GST-registered SG company gets the SG tax invoice', () => {
    expect(sgInvoiceReportName({ fiscalCountryCode: 'SG', companyVat: '200002150H' })).toBe(
      SG_INVOICE_REPORT,
    );
    expect(SG_INVOICE_REPORT).toBe('l10n_sg.report_invoice_document');
  });

  test('without a vat, without SG, or another fallback keeps the base choice', () => {
    expect(sgInvoiceReportName({ fiscalCountryCode: 'SG', companyVat: null })).toBe(
      'account.report_invoice_document',
    );
    expect(sgInvoiceReportName({ fiscalCountryCode: 'MY', companyVat: '200002150H' })).toBe(
      'account.report_invoice_document',
    );
    expect(
      sgInvoiceReportName({
        fiscalCountryCode: 'SG',
        companyVat: null,
        fallback: 'custom.report',
      }),
    ).toBe('custom.report');
  });
});

describe('Peppol document types (l10n_sg res_company.py:12-24)', () => {
  test('registers the two Billing International Singapore 3.0 formats', () => {
    expect(SG_PEPPOL_DOCUMENT_TYPES).toEqual({
      [INVOICE_URN]: 'Billing International Singapore 3.0 Invoice',
      [CREDIT_NOTE_URN]: 'Billing International Singapore 3.0 CreditNote',
    });
  });

  test('merges under the l10n_sg key without mutating the input', () => {
    const existing = { account_peppol: { 'urn:x': 'X' } };
    const merged = sgPeppolDocumentTypes(existing);
    expect(merged['account_peppol']).toEqual({ 'urn:x': 'X' });
    expect(merged['l10n_sg']).toEqual(SG_PEPPOL_DOCUMENT_TYPES);
    expect(existing).toEqual({ account_peppol: { 'urn:x': 'X' } });
    expect(sgPeppolDocumentTypes()).toEqual({ l10n_sg: SG_PEPPOL_DOCUMENT_TYPES });
  });
});
