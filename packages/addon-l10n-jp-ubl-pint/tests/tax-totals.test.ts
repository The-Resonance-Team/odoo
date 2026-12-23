import { describe, expect, test } from 'bun:test';

import { applyJpTaxSubtotalPercent, jpTaxTotalsNodeGroupingKey } from '../index';

const JPY = { name: 'JPY' };
const USD = { name: 'USD' };
const context = {
  customer: { countryCode: 'JP' },
  supplier: { countryCode: 'JP', hasVat: true },
  currency: JPY,
};

// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py:31-49
// and odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py:1483-1573.

describe('JP PINT tax subtotal percent', () => {
  test('the company-currency subtotal of a foreign-currency invoice gets a Percent', () => {
    expect(
      applyJpTaxSubtotalPercent(
        { 'cbc:Percent': { _text: null }, 'cbc:TaxableAmount': { _text: '500' } },
        {
          documentCurrency: USD,
          companyCurrency: JPY,
          taxSubtotal: { currency: JPY, percent: 10 },
        },
      ),
    ).toEqual({ 'cbc:Percent': { _text: 10 }, 'cbc:TaxableAmount': { _text: '500' } });
    // expected_xmls/invoice.xml: the JPY TaxTotal subtotal has <cbc:Percent>10.0</cbc:Percent>.
  });

  test('document-currency subtotals and same-currency invoices are untouched', () => {
    const node = { 'cbc:Percent': { _text: null } };
    expect(
      applyJpTaxSubtotalPercent(node, {
        documentCurrency: USD,
        companyCurrency: JPY,
        taxSubtotal: { currency: USD, percent: 10 },
      }),
    ).toBe(node);
    expect(
      applyJpTaxSubtotalPercent(node, {
        documentCurrency: JPY,
        companyCurrency: JPY,
        taxSubtotal: { currency: JPY, percent: 10 },
      }),
    ).toBe(node);
  });
});

describe('JP PINT tax totals grouping keys', () => {
  test('a standard tax keeps the base category, subtotal and total keys', () => {
    const keys = jpTaxTotalsNodeGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: 10 } },
      context,
    );
    expect(keys.taxCategoryKey).toMatchObject({
      taxCategoryCode: 'S',
      percent: 10,
      schemeId: 'VAT',
      isWithholding: false,
    });
    expect(keys.taxSubtotalKey).toMatchObject({ percent: 10, isWithholding: false, currency: JPY });
    expect(keys.taxTotalKey).toEqual({ isWithholding: false, currency: JPY });
  });

  test('JP keeps the withholding tax total PINT would drop', () => {
    const keys = jpTaxTotalsNodeGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: -10 } },
      context,
    );
    expect(keys.taxCategoryKey?.isWithholding).toBe(true);
    // PINT (account_edi_ubl_pint.py:375-393) nulls this key; JP bypasses it.
    expect(keys.taxTotalKey?.isWithholding).toBe(true);
  });

  test('JP keeps a company-currency subtotal key on a foreign-currency document', () => {
    const keys = jpTaxTotalsNodeGroupingKey(
      {},
      { tax: { amountType: 'percent', amount: 10 } },
      { ...context, currency: JPY },
    );
    // PINT nulls this subtotal key when the document currency is not JPY.
    expect(keys.taxSubtotalKey?.currency).toBe(JPY);
  });

  test('JP bypasses the CEN-EN16931 exemption-reason injection', () => {
    const keys = jpTaxTotalsNodeGroupingKey(
      {},
      {
        tax: {
          amountType: 'percent',
          amount: 0,
          ublCiiTaxExemptionReasonCode: 'VATEX-EU-XXX',
          ublCiiRequiresExemptionReason: false,
        },
      },
      context,
    );
    expect(keys.taxCategoryKey?.taxCategoryCode).toBe('E');
    // CEN-EN16931 (account_edi_ubl_cen_en16931.py:108-121) would set 'Exempt from tax'.
    expect(keys.taxCategoryKey?.taxExemptionReason).toBeNull();
  });

  test('no tax data still yields a 0% exempt key', () => {
    const keys = jpTaxTotalsNodeGroupingKey({}, null, context);
    expect(keys.taxCategoryKey).toMatchObject({ taxCategoryCode: 'E', percent: 0 });
  });
});
