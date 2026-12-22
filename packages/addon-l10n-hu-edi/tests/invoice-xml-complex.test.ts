import { describe, expect, test } from 'bun:test';

import { buildHuInvoiceValues, generateHuInvoiceXml } from '@odoo/addon-l10n-hu-edi';

import {
  baseInvoice,
  canonicalXml,
  expectedXml,
  tax18,
  tax27,
  taxAam,
  taxAtk,
} from './xml-fixtures';

// Ported from odoo-old/addons/l10n_hu_edi/tests/test_invoice_xml.py
// test_invoice_complex_huf (Odoo 20): several VAT rates, a cash-rounding line
// and the AAM exemption. Values transcribed from the expected Odoo XML.

const invoice = baseInvoice({
  paymentMode: 'TRANSFER',
  atkTax: taxAtk,
  lines: [
    {
      displayType: 'product',
      label: 'product_a',
      productId: 1,
      productType: 'consu',
      productDisplayName: 'product_a',
      uomId: 1,
      uomName: 'Units',
      uomEdiCode: 'PIECE',
      quantity: 3,
      priceUnit: 10,
      discount: 20,
      priceSubtotal: 24,
      priceTotal: 30.48,
      amountCurrency: -24,
      balance: -24,
      tax: tax27,
    },
    {
      displayType: 'product',
      label: 'product_b',
      productId: 2,
      productType: 'consu',
      productDisplayName: 'product_b',
      uomId: 2,
      uomName: 'Dozens',
      uomEdiCode: null,
      quantity: 1,
      priceUnit: 19.99,
      discount: 0,
      priceSubtotal: 19.99,
      priceTotal: 25.39,
      amountCurrency: -19.99,
      balance: -19.99,
      tax: tax27,
    },
    {
      displayType: 'product',
      label: 'Consultancy Service',
      productId: 3,
      productType: 'service',
      productDisplayName: 'Consultancy Service',
      uomId: 3,
      uomName: 'Hours',
      uomEdiCode: 'HOUR',
      quantity: 2,
      priceUnit: 50,
      discount: 0,
      priceSubtotal: 100,
      priceTotal: 118,
      amountCurrency: -100,
      balance: -100,
      tax: tax18,
    },
    {
      displayType: 'product',
      label: 'Item without UoM',
      productId: 4,
      productType: 'service',
      productDisplayName: 'Item without UoM',
      uomId: 1,
      uomName: 'Units',
      uomEdiCode: 'PIECE',
      quantity: 1,
      priceUnit: 200,
      discount: 0,
      priceSubtotal: 200,
      priceTotal: 200,
      amountCurrency: -200,
      balance: -200,
      tax: taxAam,
    },
    {
      displayType: 'rounding',
      label: 'Rounding to 1.00',
      quantity: 1,
      priceUnit: 0,
      discount: 0,
      priceSubtotal: 0,
      priceTotal: 0,
      amountCurrency: -0.13,
      balance: -0.13,
    },
  ],
  taxLines: [
    { tax: tax27, amountCurrency: -11.88, balance: -11.88 },
    { tax: tax18, amountCurrency: -18, balance: -18 },
  ],
  amountTotalInCurrencySigned: 374,
  amountTotalSigned: 374,
});

const eurInvoice = {
  ...invoice,
  currency: { name: 'EUR', decimalPlaces: 2 },
  invoiceDate: '2024-01-31',
  invoiceDateDue: '2024-02-01',
  exchangeRate: 380.77,
  lines: invoice.lines.filter((line) => line.displayType === 'product'),
  taxLines: [
    { tax: tax27, amountCurrency: -11.88, balance: -4522.52 },
    { tax: tax18, amountCurrency: -18, balance: -6853.86 },
  ],
  amountTotalInCurrencySigned: 373.87,
  amountTotalSigned: 142357.45,
};

describe('complex NAV invoice XML', () => {
  test('EUR invoice converts every amount to HUF (test_invoice_complex_eur)', () => {
    expect(canonicalXml(generateHuInvoiceXml(eurInvoice))).toEqual(
      canonicalXml(expectedXml('invoice_complex_eur.xml')),
    );
  });

  test('matches the Odoo invoice_complex_huf.xml tree', () => {
    expect(canonicalXml(generateHuInvoiceXml(invoice))).toEqual(
      canonicalXml(expectedXml('invoice_complex_huf.xml')),
    );
  });

  test('VAT-rate summary keeps one entry per consecutive tax group', () => {
    const values = buildHuInvoiceValues(invoice);
    expect(values.taxSummary.map((summary) => summary.vatTax?.taxType ?? null)).toEqual([
      'VAT',
      'VAT',
      'AAM',
      'ATK',
    ]);
    expect(values.taxSummary.map((summary) => summary.vatRateNetAmount)).toEqual([
      43.99, 100, 200, 0.13,
    ]);
    expect(values.taxSummary.map((summary) => summary.vatRateVatAmount)).toEqual([11.88, 18, 0, 0]);
  });

  test('totals come from the signed invoice amounts', () => {
    const values = buildHuInvoiceValues(invoice);
    expect(values.invoiceNetAmount).toBe(344.12);
    expect(values.invoiceVatAmount).toBe(29.88);
    expect(values.invoiceGrossAmount).toBe(374);
    expect(values.invoiceGrossAmountHUF).toBe(374);
  });
});
