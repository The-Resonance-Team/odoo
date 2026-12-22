import { describe, expect, test } from 'bun:test';

import { generateHuInvoiceXml, type HuXmlTax } from '@odoo/addon-l10n-hu-edi';

import { baseInvoice, canonicalXml, expectedXml, tax27 } from './xml-fixtures';

// Ported from odoo-old/addons/l10n_hu_edi/tests/test_invoice_xml.py (Odoo 20):
// each case feeds the field values Odoo computes and compares the rendered
// document with the checked-in Odoo XML, as assertXmlTreeEqual does.

const productLine = (overrides: Record<string, unknown> = {}) => ({
  displayType: 'product' as const,
  label: 'product_a',
  productId: 1,
  productType: 'consu',
  productDisplayName: 'product_a',
  uomId: 1,
  uomName: 'Units',
  uomEdiCode: 'PIECE',
  quantity: 1,
  priceUnit: 10000,
  discount: 0,
  priceSubtotal: 10000,
  priceTotal: 12700,
  amountCurrency: -10000,
  balance: -10000,
  tax: tax27,
  ...overrides,
});

describe('NAV invoice XML', () => {
  test('invoice and credit note (test_invoice_and_credit_note)', () => {
    const invoiceXml = generateHuInvoiceXml(
      baseInvoice({
        partnerBank: { accountType: 'iban', accountNumber: 'HU7357735773' },
        lines: [productLine()],
        taxLines: [{ tax: tax27, amountCurrency: -2700, balance: -2700 }],
        amountTotalInCurrencySigned: 12700,
        amountTotalSigned: 12700,
      }),
    );
    expect(canonicalXml(invoiceXml)).toEqual(canonicalXml(expectedXml('invoice_simple.xml')));

    const creditNoteXml = generateHuInvoiceXml(
      baseInvoice({
        name: 'RINV/2024/00001',
        moveType: 'out_refund',
        chainIndex: 1,
        baseInvoice: { name: 'INV/2024/00001' },
        previousChainInvoices: [{ chainIndex: -1, lineCount: 1 }],
        partnerBank: { accountType: 'iban', accountNumber: 'HU9487189480' },
        lines: [productLine()],
        taxLines: [{ tax: tax27, amountCurrency: 2700, balance: 2700 }],
        amountTotalInCurrencySigned: -12700,
        amountTotalSigned: -12700,
      }),
    );
    expect(canonicalXml(creditNoteXml)).toEqual(canonicalXml(expectedXml('credit_note.xml')));
  });

  test('discount (test_invoice_simple_deduction)', () => {
    const invoiceXml = generateHuInvoiceXml(
      baseInvoice({
        lines: [
          productLine({
            discount: 20,
            priceSubtotal: 8000,
            priceTotal: 10160,
            amountCurrency: -8000,
            balance: -8000,
          }),
        ],
        taxLines: [{ tax: tax27, amountCurrency: -2160, balance: -2160 }],
        amountTotalInCurrencySigned: 10160,
        amountTotalSigned: 10160,
      }),
    );
    expect(canonicalXml(invoiceXml)).toEqual(
      canonicalXml(expectedXml('invoice_simple_discount.xml')),
    );
  });

  test('tax included in price (test_invoice_tax_price_include)', () => {
    const tax30: HuXmlTax = { id: 5, amount: 30, taxType: 'VAT', reason: '' };
    const invoiceXml = generateHuInvoiceXml(
      baseInvoice({
        lines: [
          productLine({
            tax: tax30,
            priceSubtotal: 769.23,
            priceTotal: 1000,
            amountCurrency: -769.23,
            balance: -769.23,
          }),
          productLine({
            tax: tax30,
            priceUnit: 1000,
            discount: 20,
            priceSubtotal: 615.38,
            priceTotal: 800,
            amountCurrency: -615.38,
            balance: -615.38,
          }),
        ],
        taxLines: [{ tax: tax30, amountCurrency: -415.38, balance: -415.38 }],
        amountTotalInCurrencySigned: 1800,
        amountTotalSigned: 1800,
      }),
    );
    expect(canonicalXml(invoiceXml)).toEqual(
      canonicalXml(expectedXml('invoice_tax_price_include.xml')),
    );
  });

  test('a rounding line needs the ATK tax (account_move.py:986-996)', () => {
    expect(() =>
      generateHuInvoiceXml(
        baseInvoice({
          lines: [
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
          amountTotalInCurrencySigned: 0.13,
          amountTotalSigned: 0.13,
        }),
      ),
    ).toThrow('Please create a sales tax with type ATK (outside the scope of the VAT Act).');
  });

  test('private person customer has no VAT data or address', () => {
    const values = generateHuInvoiceXml(
      baseInvoice({
        partner: { name: 'Private Person', isCompany: false, countryCode: 'HU' },
        lines: [productLine()],
        taxLines: [{ tax: tax27, amountCurrency: -2700, balance: -2700 }],
        amountTotalInCurrencySigned: 12700,
        amountTotalSigned: 12700,
      }),
    );
    const tokens = canonicalXml(values);
    expect(tokens).toContain('<customerVatStatus>');
    expect(tokens).toContain('PRIVATE_PERSON');
    expect(tokens).not.toContain('<customerName>');
  });
});
