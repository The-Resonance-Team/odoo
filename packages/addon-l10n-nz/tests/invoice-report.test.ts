import { describe, expect, test } from 'bun:test';

import {
  isNzFiscalCountry,
  NZ_COUNTRY_CODE,
  NZ_INVOICE_REPORT_TEMPLATE,
  nzInvoiceReportName,
} from '@odoo/addon-l10n-nz';

// Expected behavior from odoo-old @67611077d3ee,
// addons/l10n_nz/models/account_move.py:8-13.
describe('nzInvoiceReportName (_get_name_invoice_report)', () => {
  test('template available and fiscal country NZ selects the NZ report', () => {
    expect(nzInvoiceReportName({ templateAvailable: true, companyFiscalCountryCode: 'NZ' })).toBe(
      'l10n_nz.report_invoice_document',
    );
  });

  test('otherwise it defers to super() (null)', () => {
    expect(
      nzInvoiceReportName({ templateAvailable: false, companyFiscalCountryCode: 'NZ' }),
    ).toBeNull();
    expect(
      nzInvoiceReportName({ templateAvailable: true, companyFiscalCountryCode: 'AU' }),
    ).toBeNull();
    expect(
      nzInvoiceReportName({ templateAvailable: true, companyFiscalCountryCode: null }),
    ).toBeNull();
    expect(
      nzInvoiceReportName({ templateAvailable: false, companyFiscalCountryCode: null }),
    ).toBeNull();
  });

  test('constants and the country helper', () => {
    expect(NZ_COUNTRY_CODE).toBe('NZ');
    expect(NZ_INVOICE_REPORT_TEMPLATE).toBe('l10n_nz.report_invoice_document');
    expect(isNzFiscalCountry('NZ')).toBe(true);
    expect(isNzFiscalCountry('nz')).toBe(false);
    expect(isNzFiscalCountry(null)).toBe(false);
  });
});
