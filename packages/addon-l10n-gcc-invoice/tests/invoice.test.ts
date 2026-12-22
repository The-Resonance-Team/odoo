import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_INVOICE_REPORT,
  GCC_INVOICE_REPORT,
  gccInvoiceReportName,
  gccInvoiceTitle,
} from '@odoo/addon-l10n-gcc-invoice';

describe('gccInvoiceReportName (l10n_gcc_invoice account_move.py:22-26)', () => {
  test('the report xmlids are the source ones', () => {
    expect(GCC_INVOICE_REPORT).toBe('l10n_gcc_invoice.l10n_gcc_report_invoice_document');
    expect(DEFAULT_INVOICE_REPORT).toBe('account.report_invoice_document');
  });

  test('selects the GCC report for a GCC company country', () => {
    expect(gccInvoiceReportName({ countryGroupCodes: ['GCC'] })).toBe(GCC_INVOICE_REPORT);
  });

  test('selects the GCC report when GCC is one of several groups', () => {
    expect(gccInvoiceReportName({ countryGroupCodes: ['EU', 'GCC'] })).toBe(GCC_INVOICE_REPORT);
  });

  test('falls back to the account default outside the GCC group', () => {
    expect(gccInvoiceReportName({ countryGroupCodes: ['EU'] })).toBe(DEFAULT_INVOICE_REPORT);
  });

  test('falls back to the account default without a country', () => {
    expect(gccInvoiceReportName(null)).toBe(DEFAULT_INVOICE_REPORT);
    expect(gccInvoiceReportName(undefined)).toBe(DEFAULT_INVOICE_REPORT);
  });

  test('keeps an inherited override as the fallback', () => {
    expect(gccInvoiceReportName({ countryGroupCodes: ['EU'] }, 'custom.report')).toBe(
      'custom.report',
    );
    expect(gccInvoiceReportName({ countryGroupCodes: ['GCC'] }, 'custom.report')).toBe(
      GCC_INVOICE_REPORT,
    );
  });
});

describe('gccInvoiceTitle (l10n_gcc_invoice account_move.py:28-31)', () => {
  test('the default hook returns no title', () => {
    expect(gccInvoiceTitle()).toBeNull();
  });
});
