import { describe, expect, test } from 'bun:test';

import {
  joPosDiscountAmount,
  joPosGrossSubtotalAndDiscount,
  joPosShouldEmitTaxTotals,
  joPosSumTaxDetails,
  joPosTaxCategoryNode,
  joPosTaxSubtotalNode,
  joPosTaxTotalNode,
  type JoPosTaxEntry,
} from '@odoo/addon-l10n-jo-edi-pos';
import type { JoTaxGroupingKey } from '@odoo/addon-l10n-jo-edi';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee). The base lines carry already computed tax details,
// like pkg-tax produces them.

const percent10: JoTaxGroupingKey = {
  key: 'percent-10',
  taxCategoryCode: 'S',
  amount: 10,
  amountType: 'percent',
};
const fixed10: JoTaxGroupingKey = {
  key: 'fixed-10',
  taxCategoryCode: 'S',
  amount: 10,
  amountType: 'fixed',
};

const entries: JoPosTaxEntry[] = [
  { groupingKey: percent10, rawTaxAmountCurrency: 90, rawTotalExcludedCurrency: 900 },
  { groupingKey: fixed10, rawTaxAmountCurrency: 10, rawTotalExcludedCurrency: 100 },
  { groupingKey: null, rawTaxAmountCurrency: 7, rawTotalExcludedCurrency: 50 },
];

describe('POS gross subtotal and discount (pos_edi_ubl_21_jo.py:133-162)', () => {
  test('a 10% line discount', () => {
    expect(
      joPosGrossSubtotalAndDiscount({
        priceUnit: 10,
        quantity: 100,
        discount: 10,
        rawTotalExcludedCurrency: 900,
        totalExcludedCurrency: 900,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 10,
      grossSubtotalCurrency: 1000,
      discountAmountCurrency: 100,
    });
  });

  test('a 100% discount falls back to the unit price times quantity', () => {
    expect(
      joPosGrossSubtotalAndDiscount({
        priceUnit: 10,
        quantity: 100,
        discount: 100,
        rawTotalExcludedCurrency: 0,
        totalExcludedCurrency: 0,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 10,
      grossSubtotalCurrency: 1000,
      discountAmountCurrency: 1000,
    });
  });

  test('a zero quantity gives a zero unit price', () => {
    expect(
      joPosGrossSubtotalAndDiscount({
        priceUnit: 10,
        quantity: 0,
        discount: 10,
        rawTotalExcludedCurrency: 0,
        totalExcludedCurrency: 0,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 0,
      grossSubtotalCurrency: 0,
      discountAmountCurrency: 0,
    });
  });

  test('the document discount sums the absolute line discounts', () => {
    const first = {
      priceUnit: 10,
      quantity: 100,
      discount: 10,
      rawTotalExcludedCurrency: 900,
      totalExcludedCurrency: 900,
    };
    const second = {
      priceUnit: 5,
      quantity: 20,
      discount: 0,
      rawTotalExcludedCurrency: 150,
      totalExcludedCurrency: 100,
    };
    expect(joPosDiscountAmount([first, second])).toBe(150);
  });
});

describe('POS tax details (pos_edi_ubl_21_jo.py:330-394)', () => {
  test('the tax sum skips ungrouped and fixed entries', () => {
    expect(joPosSumTaxDetails(entries)).toBe(90);
    expect(joPosSumTaxDetails(entries, true)).toBe(100);
    expect(joPosSumTaxDetails([])).toBe(0);
  });

  test('a line TaxTotal: percent-only TaxAmount, RoundingAmount and every subtotal', () => {
    const node = joPosTaxTotalNode({
      role: 'line',
      isRefund: false,
      isSales: false,
      entries,
      baseLineRawTotalIncluded: 990,
      baseLineRawTotalExcluded: 900,
      currencyName: 'JO',
    });
    expect(node['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(node['cbc:RoundingAmount']).toEqual({ _text: '990.000', currencyID: 'JO' });
    const subtotals = node['cac:TaxSubtotal'] as Array<Record<string, unknown>>;
    expect(subtotals).toHaveLength(2);
    expect(subtotals[0]['cbc:TaxableAmount']).toEqual({ _text: '900.000', currencyID: 'JO' });
    expect(subtotals[0]['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(subtotals[1]['cbc:TaxableAmount']).toEqual({ _text: '900.000', currencyID: 'JO' });
    expect(subtotals[1]['cbc:TaxAmount']).toEqual({ _text: '10.000', currencyID: 'JO' });
  });

  test('a document TaxTotal of an invoice has no RoundingAmount nor subtotals', () => {
    const node = joPosTaxTotalNode({
      role: 'document',
      isRefund: false,
      isSales: false,
      entries,
      currencyName: 'JO',
    });
    expect(node['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(node['cbc:RoundingAmount']).toBeNull();
    expect(node['cac:TaxSubtotal']).toBeNull();
  });

  test('a sales refund document keeps its subtotals with the group taxable amount', () => {
    const node = joPosTaxTotalNode({
      role: 'document',
      isRefund: true,
      isSales: true,
      entries,
      currencyName: 'JO',
    });
    const subtotals = node['cac:TaxSubtotal'] as Array<Record<string, unknown>>;
    expect(subtotals).toHaveLength(2);
    expect(subtotals[0]['cbc:TaxableAmount']).toEqual({ _text: '900.000', currencyID: 'JO' });
    expect(subtotals[1]['cbc:TaxableAmount']).toEqual({ _text: '100.000', currencyID: 'JO' });
  });

  test('a non-sales refund document has no subtotals', () => {
    const node = joPosTaxTotalNode({
      role: 'document',
      isRefund: true,
      isSales: false,
      entries,
      currencyName: 'JO',
    });
    expect(node['cac:TaxSubtotal']).toBeNull();
  });

  test('a percent subtotal carries its Percent and VAT tax scheme', () => {
    const node = joPosTaxSubtotalNode({
      groupingKey: percent10,
      taxableAmountCurrency: 900,
      taxAmountCurrency: 90,
      currencyName: 'JO',
    });
    expect(node['cac:TaxCategory']).toEqual({
      'cbc:ID': { _text: 'S', schemeID: 'UN/ECE 5305', schemeAgencyID: '6' },
      'cbc:Percent': { _text: 10 },
      'cac:TaxScheme': {
        'cbc:ID': { _text: 'VAT', schemeID: 'UN/ECE 5153', schemeAgencyID: '6' },
      },
    });
  });

  test('a fixed subtotal has no Percent and uses the OTH tax scheme', () => {
    const node = joPosTaxSubtotalNode({
      groupingKey: fixed10,
      taxableAmountCurrency: 100,
      taxAmountCurrency: 10,
      currencyName: 'JO',
    });
    const category = node['cac:TaxCategory'] as Record<string, unknown>;
    expect(category['cbc:Percent']).toBeNull();
    expect(category['cac:TaxScheme']).toEqual({
      'cbc:ID': { _text: 'OTH', schemeID: 'UN/ECE 5153', schemeAgencyID: '6' },
    });
  });

  test('the POS tax-category node is the parent node', () => {
    expect(joPosTaxCategoryNode(percent10)).toEqual({
      'cbc:ID': { _text: 'S', schemeID: 'UN/ECE 5305', schemeAgencyID: '6' },
      'cbc:Percent': { _text: 10 },
      'cac:TaxScheme': {
        'cbc:ID': { _text: 'VAT', schemeID: 'UN/ECE 5153', schemeAgencyID: '6' },
      },
    });
  });

  test('income taxpayers emit no tax totals', () => {
    expect(joPosShouldEmitTaxTotals(true)).toBe(false);
    expect(joPosShouldEmitTaxTotals(false)).toBe(true);
  });
});
