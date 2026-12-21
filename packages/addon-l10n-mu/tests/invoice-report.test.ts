import { describe, expect, test } from 'bun:test';

import { ACCOUNT_INVOICE_REPORT, MU_INVOICE_REPORT, invoiceReportName } from '@odoo/addon-l10n-mu';

describe('invoice report selection (l10n_mu_account account_move.py:7-12)', () => {
  test('a MU fiscal country selects the Mauritius VAT invoice', () => {
    expect(invoiceReportName('MU')).toBe(MU_INVOICE_REPORT);
    expect(MU_INVOICE_REPORT).toBe('l10n_mu_account.report_invoice_document');
  });

  test('any other or unset fiscal country keeps the account default', () => {
    expect(invoiceReportName('MT')).toBe(ACCOUNT_INVOICE_REPORT);
    expect(invoiceReportName('mu')).toBe(ACCOUNT_INVOICE_REPORT);
    expect(invoiceReportName('')).toBe(ACCOUNT_INVOICE_REPORT);
    expect(invoiceReportName(null)).toBe(ACCOUNT_INVOICE_REPORT);
    expect(invoiceReportName(undefined)).toBe(ACCOUNT_INVOICE_REPORT);
    expect(ACCOUNT_INVOICE_REPORT).toBe('account.report_invoice_document');
  });
});
