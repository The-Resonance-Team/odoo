import { describe, expect, test } from 'bun:test';

import { buildEtaInvoice } from '@odoo/addon-l10n-eg-edi-eta';

import { fixed10, invoiceInput, line, vat14 } from './invoice-fixtures';

// Ported from odoo-old/addons/l10n_eg_edi_eta/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee). The expected numbers are transcribed from the
// Odoo assertions.
describe('buildEtaInvoice, domestic (account_move.py:495-582)', () => {
  test('simple EG company invoice with 14% tax (test_1_simple_test_local_parter_with_tax)', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({
        lines: [
          line({ id: 1, priceUnit: 100, balance: 100 }),
          line({ id: 2, priceUnit: 200, balance: 200 }),
        ],
      }),
    );

    expect(invoice).toEqual({
      issuer: {
        address: {
          country: 'EG',
          governate: 'Cairo',
          regionCity: 'Iswan',
          street: '12th dec. street',
          buildingNumber: '10',
          postalCode: '12345',
          branchID: '0',
        },
        name: 'branch partner',
        type: 'B',
        id: '456789123',
      },
      receiver: {
        address: {
          country: 'EG',
          governate: 'Cairo',
          regionCity: 'Iswan',
          street: '12th dec. street',
          buildingNumber: '12',
          postalCode: '33445',
        },
        name: 'partner_a',
        type: 'B',
        id: '123456789',
      },
      documentType: 'i',
      documentTypeVersion: '1.0',
      dateTimeIssued: '2022-03-15T00:00:00Z',
      taxpayerActivityCode: '8121',
      internalID: 'INV/2022/00001',
      invoiceLines: [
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
          unitValue: { currencySold: 'EGP', amountEGP: 100 },
          discount: { rate: 0, amount: 0 },
          taxableItems: [{ taxType: 'T1', amount: 14, subType: 'V009', rate: 14 }],
          salesTotal: 100,
          netTotal: 100,
          total: 114,
        },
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
          unitValue: { currencySold: 'EGP', amountEGP: 200 },
          discount: { rate: 0, amount: 0 },
          taxableItems: [{ taxType: 'T1', amount: 28, subType: 'V009', rate: 14 }],
          salesTotal: 200,
          netTotal: 200,
          total: 228,
        },
      ],
      taxTotals: [{ taxType: 'T1', amount: 42 }],
      totalDiscountAmount: 0,
      totalSalesAmount: 300,
      netAmount: 300,
      totalAmount: 342,
      extraDiscountAmount: 0,
      totalItemsDiscountAmount: 0,
      serviceDeliveryDate: '2022-03-15',
    });
  });

  test('credit note with 14% and 10% discount (test_2_simple_test_local_parter_vat_14_discount_credit_note)', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({
        name: 'RINV/2022/00001',
        moveType: 'out_refund',
        lines: [
          line({ id: 1, priceUnit: 12, discount: 10, balance: 10.8 }),
          line({ id: 2, priceUnit: 99.96, discount: 10, balance: 89.96 }),
        ],
      }),
    );

    expect(invoice.documentType).toBe('c');
    expect(invoice.internalID).toBe('RINV/2022/00001');
    expect(invoice.serviceDeliveryDate).toBeUndefined();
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
        unitValue: { currencySold: 'EGP', amountEGP: 12 },
        discount: { rate: 10, amount: 1.2 },
        taxableItems: [{ taxType: 'T1', amount: 1.51, subType: 'V009', rate: 14 }],
        salesTotal: 12,
        netTotal: 10.8,
        total: 12.31,
      },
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
        unitValue: { currencySold: 'EGP', amountEGP: 99.95556 },
        discount: { rate: 10, amount: 9.99556 },
        taxableItems: [{ taxType: 'T1', amount: 12.59, subType: 'V009', rate: 14 }],
        salesTotal: 99.95556,
        netTotal: 89.96,
        total: 102.55,
      },
    ]);
    expect(invoice.taxTotals).toEqual([{ taxType: 'T1', amount: 14.1 }]);
    expect(invoice.totalDiscountAmount).toBe(11.19556);
    expect(invoice.totalSalesAmount).toBe(111.95556);
    expect(invoice.netAmount).toBe(100.76);
    expect(invoice.totalAmount).toBe(114.86);
  });

  test('a fixed tax joins the taxable items by tax type (test_3 multiple tax)', () => {
    const invoice = buildEtaInvoice(
      invoiceInput({
        lines: [line({ priceUnit: 100, discount: 10, balance: 90, taxes: [vat14, fixed10] })],
      }),
    );
    expect(invoice.invoiceLines[0]!.taxableItems).toEqual([
      { taxType: 'T1', amount: 12.6, subType: 'V009', rate: 14 },
      { taxType: 'T3', amount: 10, subType: 'TBL02', rate: 0 },
    ]);
    expect(invoice.taxTotals).toEqual([
      { taxType: 'T1', amount: 12.6 },
      { taxType: 'T3', amount: 10 },
    ]);
    expect(invoice.netAmount).toBe(90);
    expect(invoice.totalAmount).toBe(112.6);
  });
});
