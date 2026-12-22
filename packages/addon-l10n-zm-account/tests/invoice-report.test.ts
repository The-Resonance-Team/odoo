import { describe, expect, test } from 'bun:test';

import { ZM_INVOICE_REPORT, zmInvoiceReportName } from '@odoo/addon-l10n-zm-account';

describe('zmInvoiceReportName (account_move.py:8-11)', () => {
  test('a ZM fiscal country selects the ZM invoice document', () => {
    expect(zmInvoiceReportName('ZM')).toBe('l10n_zm_account.report_invoice_document');
    expect(ZM_INVOICE_REPORT).toBe('l10n_zm_account.report_invoice_document');
  });

  test('any other country or no country delegates to super', () => {
    expect(zmInvoiceReportName('US')).toBeNull();
    expect(zmInvoiceReportName('zm')).toBeNull();
    expect(zmInvoiceReportName('')).toBeNull();
    expect(zmInvoiceReportName(null)).toBeNull();
    expect(zmInvoiceReportName(undefined)).toBeNull();
  });
});
