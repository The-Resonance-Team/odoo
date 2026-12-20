import { describe, expect, test } from 'bun:test';

import { AU_INVOICE_REPORT, invoiceReportName } from '@odoo/addon-l10n-au';

describe('AU invoice report selection (account_move.py:8-12)', () => {
  test('an AU fiscal country selects the AU invoice document', () => {
    expect(AU_INVOICE_REPORT).toBe('l10n_au.report_invoice_document');
    expect(invoiceReportName('AU', 'account.report_invoice_document')).toBe(AU_INVOICE_REPORT);
  });

  test('other, lowercase and missing countries keep the generic report', () => {
    expect(invoiceReportName('NZ', 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
    expect(invoiceReportName('au', 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
    expect(invoiceReportName(null, 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
  });
});
