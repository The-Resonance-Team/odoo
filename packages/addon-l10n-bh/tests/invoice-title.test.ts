import { describe, expect, test } from 'bun:test';

import { bhInvoiceTitle, type BhInvoiceTitleInput } from '@odoo/addon-l10n-bh';

const base: BhInvoiceTitleInput = {
  companyCountryCode: 'BH',
  companyVat: '200000000000003',
  debitOrigin: false,
  commercialPartnerVat: '200000000000004',
};

describe('bhInvoiceTitle (_l10n_gcc_get_invoice_title, account_move.py:7-20)', () => {
  test('registered customer: Tax Invoice', () => {
    expect(bhInvoiceTitle(base)).toBe('Tax Invoice');
  });

  test('contact of a registered customer: the commercial partner VAT wins', () => {
    // A contact's own vat is empty; commercial_partner_id is the parent.
    expect(bhInvoiceTitle({ ...base, commercialPartnerVat: '200000000000004' })).toBe(
      'Tax Invoice',
    );
  });

  test('unregistered customer: Simplified Tax Invoice', () => {
    expect(bhInvoiceTitle({ ...base, commercialPartnerVat: undefined })).toBe(
      'Simplified Tax Invoice',
    );
    expect(bhInvoiceTitle({ ...base, commercialPartnerVat: '' })).toBe('Simplified Tax Invoice');
    expect(bhInvoiceTitle({ ...base, commercialPartnerVat: null })).toBe('Simplified Tax Invoice');
  });

  test('company without VAT delegates to super', () => {
    expect(bhInvoiceTitle({ ...base, companyVat: undefined })).toBe(false);
    expect(bhInvoiceTitle({ ...base, companyVat: '' })).toBe(false);
    expect(bhInvoiceTitle({ ...base, companyVat: null })).toBe(false);
  });

  test('debit note delegates to super', () => {
    expect(bhInvoiceTitle({ ...base, debitOrigin: true })).toBe(false);
  });

  test('non-Bahrain company delegates to super', () => {
    expect(bhInvoiceTitle({ ...base, companyCountryCode: 'AE' })).toBe(false);
    expect(bhInvoiceTitle({ ...base, companyCountryCode: null })).toBe(false);
    expect(bhInvoiceTitle({ ...base, companyCountryCode: undefined })).toBe(false);
  });
});
