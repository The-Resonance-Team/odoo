import { describe, expect, test } from 'bun:test';

import {
  checkHuInvoices,
  type HuCheckCompany,
  type HuCheckInvoice,
  type HuCheckLine,
  type HuCheckPartner,
  type HuCheckTax,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/models/account_move.py:325-462
// (Odoo 20). Odoo asserts a clean invoice in test_flows_mocked.py
// (assertFalse(invoice._l10n_hu_edi_check_invoices())); each other case is a
// branch of the source checks.

const company: HuCheckCompany = {
  id: 1,
  vat: '27725414-2-13',
  groupVat: null,
  countryCode: 'HU',
  zip: '1073',
  city: 'Budapest',
  street: 'Akácfa utca 74.',
  currencyName: 'HUF',
  hasEdiServerMode: true,
};

const partner: HuCheckPartner = {
  id: 10,
  isCompany: true,
  vat: '14933477-2-13',
  groupVat: null,
  countryCode: 'HU',
  zip: '4000',
  city: 'Debrecen',
  street: 'Alkotmány utca 11.',
};

const tax27: HuCheckTax = {
  id: 100,
  navTaxType: 'VAT',
  priceInclude: false,
  includeBaseAmount: false,
  isBaseAffected: true,
};
const line: HuCheckLine = { id: 1000, displayType: 'product', taxes: [tax27] };

function invoice(overrides: Partial<HuCheckInvoice> = {}): HuCheckInvoice {
  return {
    id: 500,
    company,
    partner,
    partnerBank: { id: 900, accountNumber: 'HU42117730161111101800000000' },
    invoiceDate: '2024-02-01',
    today: '2024-02-01',
    lines: [line],
    chainInvoices: [{ id: 500, ediState: null }],
    advanceInvoices: [],
    ...overrides,
  };
}

describe('_l10n_hu_edi_check_invoices', () => {
  test('a clean invoice raises nothing', () => {
    expect(checkHuInvoices([invoice()])).toEqual({});
  });

  test('company VAT, address, currency and credentials', () => {
    const errors = checkHuInvoices([
      invoice({
        company: {
          id: 1,
          countryCode: null,
          zip: null,
          city: null,
          street: null,
          currencyName: 'USD',
          hasEdiServerMode: false,
        },
      }),
    ]);
    expect(Object.keys(errors)).toEqual([
      'l10n_hu_edi_company_vat_missing',
      'l10n_hu_edi_company_address_missing',
      'l10n_hu_edi_company_not_huf',
      'l10n_hu_edi_company_credentials_missing',
    ]);
    expect(errors.l10n_hu_edi_company_vat_missing).toEqual({
      message: 'Please set company VAT number!',
      actionText: 'View Company/ies',
      records: { model: 'res.company', ids: [1] },
    });
    expect(errors.l10n_hu_edi_company_credentials_missing?.message).toBe(
      'Please set NAV credentials in the Accounting Settings!',
    );
  });

  test('company VAT and group VAT format', () => {
    expect(checkHuInvoices([invoice({ company: { ...company, vat: '123' } })])).toHaveProperty(
      'l10n_hu_edi_company_vat_invalid',
    );
    expect(
      checkHuInvoices([invoice({ company: { ...company, groupVat: 'HU123' } })]),
    ).toHaveProperty('l10n_hu_edi_company_vat_invalid');
    expect(
      checkHuInvoices([invoice({ company: { ...company, vat: null, groupVat: '17781774-5-44' } })]),
    ).not.toHaveProperty('l10n_hu_edi_company_vat_invalid');
  });

  test('invalid recipient bank account', () => {
    const errors = checkHuInvoices([
      invoice({ partnerBank: { id: 900, accountNumber: 'HU7357735773' } }),
    ]);
    expect(errors.l10n_hu_edi_partner_bank_account_invalid?.records).toEqual({
      model: 'res.partner.bank',
      ids: [900],
    });
  });

  test('partner VAT and address', () => {
    const errors = checkHuInvoices([invoice({ partner: { ...partner, vat: null, zip: null } })]);
    expect(Object.keys(errors)).toEqual([
      'l10n_hu_edi_partner_vat_missing',
      'l10n_hu_edi_partner_address_missing',
    ]);
  });

  test('partner VAT is only format-checked for Hungarian companies', () => {
    expect(checkHuInvoices([invoice({ partner: { ...partner, vat: '123' } })])).toHaveProperty(
      'l10n_hu_edi_partner_vat_invalid',
    );
    expect(
      checkHuInvoices([invoice({ partner: { ...partner, countryCode: 'DE', vat: 'DE123' } })]),
    ).not.toHaveProperty('l10n_hu_edi_partner_vat_invalid');
  });

  test('invoice date must be today', () => {
    const errors = checkHuInvoices([invoice({ invoiceDate: '2024-01-31' })]);
    expect(errors.l10n_hu_edi_invoice_date_not_today?.records).toEqual({
      model: 'account.move',
      ids: [500],
    });
  });

  test('earlier chain invoices must be sent first', () => {
    const errors = checkHuInvoices([
      invoice({
        chainInvoices: [
          { id: 400, ediState: 'confirmed' },
          { id: 401, ediState: null },
          { id: 501, ediState: null },
          { id: 500, ediState: null },
        ],
      }),
    ]);
    expect(errors.l10n_hu_edi_invoice_chain_not_confirmed?.records).toEqual({
      model: 'account.move',
      ids: [401],
    });
  });

  test('advance invoices must be paid and sent', () => {
    expect(
      checkHuInvoices([
        invoice({
          advanceInvoices: [{ id: 600, paymentState: 'not_paid', ediState: 'confirmed' }],
        }),
      ]),
    ).toHaveProperty('l10n_hu_edi_invoice_advance_not_paid');
    expect(
      checkHuInvoices([
        invoice({ advanceInvoices: [{ id: 600, paymentState: 'paid', ediState: null }] }),
      ]),
    ).toHaveProperty('l10n_hu_edi_invoice_advance_not_paid');
    expect(
      checkHuInvoices([
        invoice({ advanceInvoices: [{ id: 600, paymentState: 'paid', ediState: 'confirmed' }] }),
      ]),
    ).not.toHaveProperty('l10n_hu_edi_invoice_advance_not_paid');
    expect(
      checkHuInvoices([
        invoice({ advanceInvoices: [{ id: 500, paymentState: 'paid', ediState: null }] }),
      ]),
    ).not.toHaveProperty('l10n_hu_edi_invoice_advance_not_paid');
  });

  test('exactly one VAT tax per product line', () => {
    const noTax: HuCheckLine = { id: 1001, displayType: 'product', taxes: [] };
    const twoVat: HuCheckLine = {
      id: 1002,
      displayType: 'product',
      taxes: [tax27, { ...tax27, id: 101 }],
    };
    const vatAndExcise: HuCheckLine = {
      id: 1003,
      displayType: 'product',
      taxes: [
        tax27,
        {
          id: 102,
          navTaxType: null,
          priceInclude: true,
          includeBaseAmount: true,
          isBaseAffected: true,
        },
      ],
    };
    expect(checkHuInvoices([invoice({ lines: [noTax] })])).toHaveProperty(
      'l10n_hu_edi_invoice_line_not_one_vat_tax',
    );
    expect(checkHuInvoices([invoice({ lines: [twoVat] })])).toHaveProperty(
      'l10n_hu_edi_invoice_line_not_one_vat_tax',
    );
    expect(checkHuInvoices([invoice({ lines: [vatAndExcise] })])).not.toHaveProperty(
      'l10n_hu_edi_invoice_line_not_one_vat_tax',
    );
    expect(
      checkHuInvoices([invoice({ lines: [{ id: 1004, displayType: 'rounding', taxes: [] }] })]),
    ).not.toHaveProperty('l10n_hu_edi_invoice_line_not_one_vat_tax');
  });

  test('non-VAT taxes must be price-included and affect subsequent taxes', () => {
    const excise = (overrides: Partial<HuCheckTax>): HuCheckLine => ({
      id: 1005,
      displayType: 'product',
      taxes: [
        {
          id: 103,
          navTaxType: null,
          priceInclude: true,
          includeBaseAmount: true,
          isBaseAffected: true,
          ...overrides,
        },
      ],
    });
    expect(checkHuInvoices([invoice({ lines: [excise({ priceInclude: false })] })])).toHaveProperty(
      'l10n_hu_edi_invoice_line_non_vat_taxes_misconfigured',
    );
    expect(
      checkHuInvoices([invoice({ lines: [excise({ includeBaseAmount: false })] })]),
    ).toHaveProperty('l10n_hu_edi_invoice_line_non_vat_taxes_misconfigured');
    expect(checkHuInvoices([invoice({ lines: [excise({})] })])).not.toHaveProperty(
      'l10n_hu_edi_invoice_line_non_vat_taxes_misconfigured',
    );
  });

  test('VAT taxes must be affected by previous taxes', () => {
    expect(
      checkHuInvoices([
        invoice({
          lines: [
            { id: 1006, displayType: 'product', taxes: [{ ...tax27, isBaseAffected: false }] },
          ],
        }),
      ]),
    ).toHaveProperty('l10n_hu_edi_invoice_line_vat_taxes_misconfigured');
  });

  test('records are aggregated and de-duplicated across invoices', () => {
    const errors = checkHuInvoices([
      invoice({
        id: 500,
        company: { ...company, vat: null },
        partnerBank: { id: 900, accountNumber: 'HU735' },
      }),
      invoice({
        id: 501,
        company: { ...company, vat: null },
        partnerBank: { id: 900, accountNumber: 'HU735' },
      }),
    ]);
    expect(errors.l10n_hu_edi_company_vat_missing?.records.ids).toEqual([1]);
    expect(errors.l10n_hu_edi_partner_bank_account_invalid?.records.ids).toEqual([900]);
  });
});
