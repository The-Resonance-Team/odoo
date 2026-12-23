import { describe, expect, test } from 'bun:test';

import {
  hsnSummaryTable,
  type HsnBaseLineInput,
  type HsnBaseLineWithDetails,
  type HsnTaxInput,
} from '@odoo/addon-l10n-in-pos';
import { computeBaseLinesTaxDetails, type CompanyInput, type GroupTaxInput } from '@odoo/pkg-tax';

/**
 * Expected values are transcribed from l10n_in/tests/test_hsn_summary.py
 * (TestL10nInHSNSummary), which also runs the JavaScript mirror.
 * Taxes mirror l10n_in/data/template/account.tax-in.csv: the GST groups are
 * SGST+CGST children (include_base_amount, not base affected) and the CESS
 * group is 5% + 1.591 fixed.
 */
const INR = { id: 1, rounding: 0.01, decimalPlaces: 2 };
const company: CompanyInput = { currency: INR, taxCalculationRoundingMethod: 'round_per_line' };

const tax = (
  id: number,
  amount: number,
  gstType: HsnTaxInput['l10nInGstTaxType'],
  amountType: 'percent' | 'fixed' = 'percent',
): HsnTaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType,
  includeBaseAmount: true,
  isBaseAffected: false,
  l10nInGstTaxType: gstType,
});

const gst5: GroupTaxInput = {
  id: 10,
  sequence: 1,
  amountType: 'group',
  children: [tax(11, 2.5, 'cgst'), tax(12, 2.5, 'sgst')],
};
const gst18: GroupTaxInput = {
  id: 20,
  sequence: 1,
  amountType: 'group',
  children: [tax(21, 9, 'cgst'), tax(22, 9, 'sgst')],
};
const igst5 = tax(30, 5, 'igst');
const igst18 = tax(31, 18, 'igst');
const cess5Plus1591: GroupTaxInput = {
  id: 40,
  sequence: 100,
  amountType: 'group',
  children: [tax(41, 5, 'cess'), tax(42, 1.591, 'cess', 'fixed')],
};

function line(
  id: number,
  values: {
    quantity: number;
    priceUnit: number;
    uom?: string;
    hsn?: string | null;
    taxes?: readonly (HsnTaxInput | GroupTaxInput)[];
  },
): HsnBaseLineInput {
  return {
    id,
    priceUnit: values.priceUnit,
    quantity: values.quantity,
    taxes: values.taxes ?? [],
    currency: INR,
    rate: 1.0,
    l10nInHsnCode: values.hsn === undefined ? '1234' : values.hsn,
    productUomName: values.uom ?? 'Units',
  };
}

function summarize(lines: readonly HsnBaseLineInput[]) {
  const detailed = computeBaseLinesTaxDetails(
    lines,
    company,
  ) as unknown as HsnBaseLineWithDetails[];
  return hsnSummaryTable(detailed, false);
}

describe('hsnSummaryTable (l10n_in/models/account_tax.py:66-140)', () => {
  test('GST 5% and 18%: quantity and untaxed amount per rate', () => {
    const summary = summarize([
      line(0, { quantity: 2.0, priceUnit: 100.0, taxes: [gst5] }),
      line(1, { quantity: 1.0, priceUnit: 600.0, taxes: [gst5] }),
      line(2, { quantity: 5.0, priceUnit: 300.0, taxes: [gst5] }),
      line(3, { quantity: 2.0, priceUnit: 100.0, taxes: [gst18] }),
      line(4, { quantity: 1.0, priceUnit: 600.0, taxes: [gst18] }),
      line(5, { quantity: 5.0, priceUnit: 300.0, taxes: [gst18] }),
    ]);
    expect(summary).toEqual({
      has_igst: false,
      has_gst: true,
      has_cess: false,
      nb_columns: 7,
      display_uom: false,
      items: [
        {
          l10n_in_hsn_code: '1234',
          uom_name: 'Units',
          rate: 5,
          quantity: 8,
          amount_untaxed: 2300,
          tax_amount_igst: 0,
          tax_amount_cgst: 57.5,
          tax_amount_sgst: 57.5,
          tax_amount_cess: 0,
        },
        {
          l10n_in_hsn_code: '1234',
          uom_name: 'Units',
          rate: 18,
          quantity: 8,
          amount_untaxed: 2300,
          tax_amount_igst: 0,
          tax_amount_cgst: 207,
          tax_amount_sgst: 207,
          tax_amount_cess: 0,
        },
      ],
    });
  });

  test('a different UoM splits the row', () => {
    const summary = summarize([
      line(0, { quantity: 2.0, priceUnit: 100.0, taxes: [gst5] }),
      line(1, { quantity: 1.0, priceUnit: 12000.0, uom: 'Dozens', taxes: [gst5] }),
      line(2, { quantity: 5.0, priceUnit: 300.0, taxes: [gst5] }),
      line(3, { quantity: 2.0, priceUnit: 100.0, taxes: [gst18] }),
      line(4, { quantity: 1.0, priceUnit: 600.0, taxes: [gst18] }),
      line(5, { quantity: 5.0, priceUnit: 300.0, taxes: [gst18] }),
    ]);
    expect(summary.items.map((item) => [item.uom_name, item.rate, item.quantity])).toEqual([
      ['Units', 5, 7],
      ['Dozens', 5, 1],
      ['Units', 18, 8],
    ]);
    expect(summary.items.map((item) => item.tax_amount_cgst)).toEqual([42.5, 300, 207]);
  });

  test('CESS adds a column and its amount', () => {
    const summary = summarize([
      line(0, { quantity: 1.0, priceUnit: 15.8, taxes: [gst18, cess5Plus1591] }),
    ]);
    expect(summary.has_cess).toBe(true);
    expect(summary.nb_columns).toBe(8);
    const [item] = summary.items;
    expect(item).toMatchObject({
      rate: 18,
      quantity: 1,
      amount_untaxed: 15.8,
      tax_amount_cgst: 1.42,
      tax_amount_sgst: 1.42,
    });
    expect(item?.tax_amount_cess).toBeCloseTo(2.38, 10);
  });

  test('mixed HSN codes make one row each', () => {
    const summary = summarize([
      line(0, { quantity: 1.0, priceUnit: 100.0, hsn: '1234', taxes: [gst18] }),
      line(1, { quantity: 2.0, priceUnit: 50.0, hsn: '1234', taxes: [gst18] }),
      line(2, { quantity: 1.0, priceUnit: 100.0, hsn: '4321', taxes: [gst18] }),
      line(3, { quantity: 2.0, priceUnit: 50.0, hsn: '4321', taxes: [gst18] }),
    ]);
    expect(
      summary.items.map((item) => [
        item.l10n_in_hsn_code,
        item.quantity,
        item.amount_untaxed,
        item.tax_amount_cgst,
      ]),
    ).toEqual([
      ['1234', 3, 200, 18],
      ['4321', 3, 200, 18],
    ]);
  });

  test('lines without taxes keep a zero-rate row and no GST flags', () => {
    const summary = summarize([
      line(0, { quantity: 1.0, priceUnit: 350.0 }),
      line(1, { quantity: 1.0, priceUnit: 350.0 }),
    ]);
    expect(summary).toEqual({
      has_igst: false,
      has_gst: false,
      has_cess: false,
      nb_columns: 5,
      display_uom: false,
      items: [
        {
          l10n_in_hsn_code: '1234',
          uom_name: 'Units',
          rate: 0,
          quantity: 2,
          amount_untaxed: 700,
          tax_amount_igst: 0,
          tax_amount_cgst: 0,
          tax_amount_sgst: 0,
          tax_amount_cess: 0,
        },
      ],
    });
  });

  test('a line without HSN code is skipped', () => {
    const summary = summarize([
      line(0, { quantity: 1.0, priceUnit: 100.0, hsn: null, taxes: [gst18] }),
    ]);
    expect(summary.items).toEqual([]);
    expect(summary.has_gst).toBe(false);
  });

  test('IGST sets has_igst and no GST', () => {
    const summary = summarize([
      line(0, { quantity: 2.0, priceUnit: 100.0, taxes: [igst5] }),
      line(1, { quantity: 2.0, priceUnit: 100.0, taxes: [igst18] }),
    ]);
    expect(summary.has_igst).toBe(true);
    expect(summary.has_gst).toBe(false);
    expect(summary.nb_columns).toBe(6);
    expect(summary.items.map((item) => item.tax_amount_igst)).toEqual([10, 36]);
  });

  test('display_uom is passed through', () => {
    const detailed = computeBaseLinesTaxDetails(
      [line(0, { quantity: 1.0, priceUnit: 100.0, taxes: [gst18] })],
      company,
    ) as unknown as HsnBaseLineWithDetails[];
    expect(hsnSummaryTable(detailed, true).display_uom).toBe(true);
  });
});
