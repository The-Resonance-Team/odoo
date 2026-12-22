import { describe, expect, test } from 'bun:test';

import { buildEtaInvoice } from '@odoo/addon-l10n-eg-edi-eta';

import { AED, cm, exempt, invoiceInput, line, partnerA } from './invoice-fixtures';

// Ported from odoo-old/addons/l10n_eg_edi_eta/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), export and header cases.
describe('buildEtaInvoice, export and header extras (account_move.py:495-582)', () => {
  test('foreign currency export invoice (test_6 foreign currency)', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({
        partner: {
          ...partnerA,
          name: 'partner_b',
          countryCode: 'US',
          commercialCountryCode: 'US',
          stateName: 'New York',
          city: 'New York City',
          street: '5th avenue street',
          zip: '54321',
          vat: 'ESF35999705',
        },
        lines: [
          line({
            id: 1,
            priceUnit: 100,
            discount: 10,
            balance: 454.28,
            taxes: [exempt],
            currency: AED,
            rate: 0.198117095128,
          }),
          line({
            id: 2,
            priceUnit: 100.35,
            quantity: 5,
            discount: 13,
            balance: 2203.34,
            taxes: [exempt],
            currency: AED,
            rate: 0.198117095128,
            itemCode: 'EG-EGS-TEST',
            unitType: 'CMT',
            lineUom: cm,
            productUom: cm,
          }),
        ],
        currencyName: 'AED',
        currencyExchangeRate: 5.04756,
      }),
    );

    expect(invoice.documentType).toBe('ei');
    expect(invoice.invoiceLines).toEqual([
      {
        description: 'product_a',
        itemType: 'GS1',
        itemCode: '1KGS1TEST',
        unitType: 'C62',
        quantity: 1,
        internalCode: '',
        valueDifference: 0,
        totalTaxableFees: 0,
        itemsDiscount: 0,
        unitValue: {
          currencySold: 'AED',
          amountEGP: 504.75556,
          currencyExchangeRate: 5.04756,
          amountSold: 100,
        },
        discount: { rate: 10, amount: 50.47556 },
        taxableItems: [{ taxType: 'T1', amount: 0, subType: 'V003', rate: 0 }],
        salesTotal: 504.75556,
        netTotal: 454.28,
        total: 454.28,
        weightUnitType: 'KGM',
        weightQuantity: 0.1,
      },
      {
        description: 'product_a',
        itemType: 'EGS',
        itemCode: 'EG-EGS-TEST',
        unitType: 'CMT',
        quantity: 5,
        internalCode: '',
        valueDifference: 0,
        totalTaxableFees: 0,
        itemsDiscount: 0,
        unitValue: {
          currencySold: 'AED',
          amountEGP: 506.51494,
          currencyExchangeRate: 5.04756,
          amountSold: 100.35,
        },
        discount: { rate: 13, amount: 329.23471 },
        taxableItems: [{ taxType: 'T1', amount: 0, subType: 'V003', rate: 0 }],
        salesTotal: 2532.57471,
        netTotal: 2203.34,
        total: 2203.34,
        weightUnitType: 'KGM',
        weightQuantity: 0.5,
      },
    ]);
    expect(invoice.taxTotals).toEqual([{ taxType: 'T1', amount: 0 }]);
    expect(invoice.totalDiscountAmount).toBe(379.71027);
    expect(invoice.totalSalesAmount).toBe(3037.33027);
    expect(invoice.netAmount).toBe(2657.62);
    expect(invoice.totalAmount).toBe(2657.62);
  });

  test('header extras: demo signature, references and order references', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({
        moveType: 'out_refund',
        partner: { ...partnerA, countryCode: 'US', commercialCountryCode: 'US' },
        origin: { uuid: 'ORIGIN-UUID' },
        ref: 'PO-1',
        invoiceOrigin: 'SO-1',
        isDemo: true,
        lines: [line({ taxes: [exempt], balance: 100 })],
      }),
    );
    expect(invoice.documentType).toBe('ec');
    expect(invoice.references).toEqual(['ORIGIN-UUID']);
    expect(invoice.purchaseOrderReference).toBe('PO-1');
    expect(invoice.salesOrderReference).toBe('SO-1');
    expect(invoice.signatures).toEqual([{ i: 'i' }]);
  });

  test('does not add references to a domestic credit note', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({ moveType: 'out_refund', origin: { uuid: 'ORIGIN-UUID' } }),
    );
    expect(invoice.documentType).toBe('c');
    expect(invoice.references).toBeUndefined();
  });
});
