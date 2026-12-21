import { describe, expect, test } from 'bun:test';

import {
  AE_INVOICE_REPORT,
  gccInvoiceTitle,
  invoiceReportName,
  isSimplifiedInvoice,
} from '@odoo/addon-l10n-ae';

describe('invoice decisions (l10n_ae/models/account_move.py)', () => {
  test('_get_name_invoice_report: AE prints the AE report, others keep account default', () => {
    expect(AE_INVOICE_REPORT).toBe('l10n_ae.l10n_ae_report_invoice_document');
    expect(invoiceReportName('AE')).toBe(AE_INVOICE_REPORT);
    expect(invoiceReportName('SA')).toBe('account.report_invoice_document');
    expect(invoiceReportName('US')).toBe('account.report_invoice_document');
    expect(invoiceReportName(null)).toBe('account.report_invoice_document');
    expect(invoiceReportName(undefined)).toBe('account.report_invoice_document');
  });

  test('_l10n_ae_is_simplified: B2C when the commercial partner is not a company', () => {
    expect(isSimplifiedInvoice(false)).toBe(true);
    expect(isSimplifiedInvoice(true)).toBe(false);
  });

  test('_l10n_gcc_get_invoice_title: AE titles, null (super) elsewhere', () => {
    expect(gccInvoiceTitle({ countryCode: 'AE', simplified: true })).toBe('Simplified Tax Invoice');
    expect(gccInvoiceTitle({ countryCode: 'AE', simplified: false })).toBe('Tax Invoice');
    // l10n_gcc_invoice returns False for a non-AE company: no title.
    expect(gccInvoiceTitle({ countryCode: 'SA', simplified: true })).toBeNull();
    expect(gccInvoiceTitle({ countryCode: null, simplified: false })).toBeNull();
  });
});
