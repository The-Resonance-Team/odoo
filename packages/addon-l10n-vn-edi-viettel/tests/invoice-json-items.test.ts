import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson, itemInformation, taxBreakdowns } from '../index';
import { invoiceJson, invoiceLine, ROUNDING, taxGroup } from './invoice-fixtures';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/tests/test_edi.py
// (test_json_data_generation_no_product, test_line_note_in_json,
// test_sale_discount_product_in_json, test_decimal_rounding), Odoo 20 @
// 67611077d3ee.

describe('itemInformation (account_move.py:562-617)', () => {
  test('a line without a product falls back to Odoo defaults (test_json_data_generation_no_product)', () => {
    const [item] = itemInformation(
      [
        invoiceLine({
          label: 'test line',
          productCode: null,
          uomName: null,
          priceUnit: 250,
          priceSubtotal: 250,
          priceTotal: 275,
          taxAmounts: [10],
        }),
      ],
      'out_invoice',
    );
    expect(item).toEqual({
      itemCode: '',
      itemName: 'test line',
      unitName: 'Units',
      unitPrice: 250,
      quantity: 1,
      itemTotalAmountWithoutTax: 250,
      taxPercentage: 10,
      taxAmount: 25,
      discount: 0,
      itemTotalAmountAfterDiscount: 250,
      itemTotalAmountWithTax: 275,
      selection: 1,
    });
  });

  test('a note line keeps only its selection and name (test_line_note_in_json)', () => {
    const items = itemInformation(
      [
        invoiceLine({
          displayType: 'line_note',
          label: 'This is a note line',
          priceUnit: 0,
          quantity: 0,
          priceSubtotal: 0,
          priceTotal: 0,
          taxAmounts: [],
        }),
      ],
      'out_invoice',
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toEqual({ selection: 2, itemName: 'This is a note line' });
    expect(Object.keys(items[0]!)).toEqual(['selection', 'itemName']);
  });

  test('section lines are not sent', () => {
    expect(
      itemInformation(
        [invoiceLine({ displayType: 'line_section', label: 'Section' })],
        'out_invoice',
      ),
    ).toEqual([]);
  });

  test('a discount line is absolute and non-increasing (test_sale_discount_product_in_json)', () => {
    const [item] = itemInformation(
      [
        invoiceLine({
          priceUnit: -200,
          priceSubtotal: -200,
          priceTotal: -200,
          taxAmounts: [],
          isDiscountLine: true,
        }),
      ],
      'out_invoice',
    );
    expect(item?.selection).toBe(3);
    expect(item?.isIncreaseItem).toBe(false);
    expect(item?.unitPrice).toBe(200);
    expect(item?.quantity).toBe(1);
    expect(item?.itemTotalAmountWithoutTax).toBe(200);
    expect(item?.itemTotalAmountAfterDiscount).toBe(200);
    expect(item?.itemTotalAmountWithTax).toBe(200);
  });

  test('a downpayment line follows the discount branch', () => {
    const [item] = itemInformation(
      [
        invoiceLine({
          priceUnit: -50,
          priceSubtotal: -50,
          priceTotal: -50,
          isDownpaymentLine: true,
        }),
      ],
      'out_invoice',
    );
    expect(item?.selection).toBe(3);
    expect(item?.unitPrice).toBe(50);
  });

  test('a credit note line sends a negative unit price and adjustment fields (test_adjustment_invoice)', () => {
    const [item] = itemInformation(
      [
        invoiceLine({
          priceUnit: 100,
          priceSubtotal: 100,
          priceTotal: 110,
        }),
      ],
      'out_refund',
    );
    expect(item).toMatchObject({
      unitPrice: -100,
      itemTotalAmountWithoutTax: 100,
      taxAmount: 10,
      itemTotalAmountWithTax: 110,
      adjustmentTaxAmount: 10,
      isIncreaseItem: false,
    });
  });

  test('a tax percentage of 0 falls back to -2, like no tax', () => {
    expect(
      itemInformation([invoiceLine({ taxAmounts: [0] })], 'out_invoice')[0]?.taxPercentage,
    ).toBe(-2);
    expect(
      itemInformation([invoiceLine({ taxAmounts: [] })], 'out_invoice')[0]?.taxPercentage,
    ).toBe(-2);
  });

  test('tax amounts are rounded half-up at the currency rounding (test_decimal_rounding)', () => {
    const [item] = itemInformation(
      [
        invoiceLine({
          priceUnit: 1000.25,
          priceSubtotal: 1000.25,
          priceTotal: 1100.275,
          currencyRounding: ROUNDING,
        }),
      ],
      'out_invoice',
    );
    expect(item?.taxAmount).toBe(100.03);
  });

  test('the item name is shortened to 500 characters with an ellipsis', () => {
    const [item] = itemInformation([invoiceLine({ label: 'word '.repeat(200) })], 'out_invoice');
    expect(item?.itemName).toBe('word '.repeat(99).trimEnd() + '...');
    expect(item?.itemName.length).toBeLessThanOrEqual(500);
  });

  test('newlines in the label become spaces', () => {
    expect(
      itemInformation([invoiceLine({ label: 'line1\nline2' })], 'out_invoice')[0]?.itemName,
    ).toBe('line1 line2');
  });
});

describe('taxBreakdowns (account_move.py:619-639)', () => {
  test('customer invoices mark amounts positive', () => {
    expect(taxBreakdowns([taxGroup()], 'out_invoice')).toEqual([
      {
        taxPercentage: 10,
        taxableAmount: 1000,
        taxAmount: 100,
        taxableAmountPos: true,
        taxAmountPos: true,
      },
    ]);
  });

  test('adjustment invoices are considered negative', () => {
    expect(taxBreakdowns([taxGroup()], 'out_refund')[0]).toMatchObject({
      taxableAmountPos: false,
      taxAmountPos: false,
    });
  });

  test('the grouping order is preserved and one entry per percentage is emitted', () => {
    const groups = [
      taxGroup({ taxPercentage: 10, baseAmountCurrency: 1000, taxAmountCurrency: 100 }),
      taxGroup({ taxPercentage: 8, baseAmountCurrency: 500, taxAmountCurrency: 40 }),
    ];
    expect(taxBreakdowns(groups, 'out_invoice').map((row) => row.taxPercentage)).toEqual([10, 8]);
  });
});

describe('generateInvoiceJson in a non-VN context', () => {
  test('a refund keeps the tax breakdown flags false', () => {
    const json = generateInvoiceJson(
      invoiceJson({ general: { ...invoiceJson().general, moveType: 'out_refund' } }),
    );
    expect(json.taxBreakdowns[0]?.taxableAmountPos).toBe(false);
    expect(json.itemInfo[0]?.adjustmentTaxAmount).toBe(100);
  });
});
