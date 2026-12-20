import { describe, expect, test } from 'bun:test';

import {
  hsnSummary,
  type GstTaxType,
  type HsnSummaryBaseLine,
  type HsnSummaryTax,
} from '@odoo/addon-l10n-in';

const tax = (id: number, amount: number, gstType: GstTaxType | null): HsnSummaryTax => ({
  id,
  amount,
  gstTaxType: gstType,
});

const baseLine = (input: {
  hsn: string | null;
  uom?: string;
  quantity: number;
  totalExcluded: number;
  delta?: number;
  taxes: readonly (readonly [HsnSummaryTax, number])[];
}): HsnSummaryBaseLine => ({
  hsnCode: input.hsn,
  uomName: input.uom ?? 'Units',
  quantity: input.quantity,
  totalExcludedCurrency: input.totalExcluded,
  deltaTotalExcludedCurrency: input.delta ?? 0,
  taxesData: input.taxes.map(([t, taxAmountCurrency]) => ({ tax: t, taxAmountCurrency })),
});

describe('HSN summary (test_hsn_summary.py vectors)', () => {
  const cgst5 = tax(1, 2.5, 'cgst');
  const sgst5 = tax(2, 2.5, 'sgst');
  const cgst18 = tax(3, 9, 'cgst');
  const sgst18 = tax(4, 9, 'sgst');

  test('GST 5% and 18% lines group by HSN, UoM and rate', () => {
    const result = hsnSummary(
      [
        baseLine({
          hsn: '1234',
          quantity: 2,
          totalExcluded: 200,
          taxes: [
            [cgst5, 5],
            [sgst5, 5],
          ],
        }),
        baseLine({
          hsn: '1234',
          quantity: 1,
          totalExcluded: 600,
          taxes: [
            [cgst5, 15],
            [sgst5, 15],
          ],
        }),
        baseLine({
          hsn: '1234',
          quantity: 5,
          totalExcluded: 1500,
          taxes: [
            [cgst5, 37.5],
            [sgst5, 37.5],
          ],
        }),
        baseLine({
          hsn: '1234',
          quantity: 2,
          totalExcluded: 200,
          taxes: [
            [cgst18, 18],
            [sgst18, 18],
          ],
        }),
        baseLine({
          hsn: '1234',
          quantity: 1,
          totalExcluded: 600,
          taxes: [
            [cgst18, 54],
            [sgst18, 54],
          ],
        }),
        baseLine({
          hsn: '1234',
          quantity: 5,
          totalExcluded: 1500,
          taxes: [
            [cgst18, 135],
            [sgst18, 135],
          ],
        }),
      ],
      false,
    );
    expect(result).toEqual({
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

  test('a different UoM is a different item', () => {
    const result = hsnSummary(
      [
        baseLine({
          hsn: '1234',
          quantity: 2,
          totalExcluded: 200,
          taxes: [
            [cgst5, 5],
            [sgst5, 5],
          ],
        }),
        baseLine({
          hsn: '1234',
          uom: 'Dozens',
          quantity: 1,
          totalExcluded: 12000,
          taxes: [
            [cgst5, 300],
            [sgst5, 300],
          ],
        }),
      ],
      true,
    );
    expect(result.items.map((item) => [item.uom_name, item.quantity, item.amount_untaxed])).toEqual(
      [
        ['Units', 2, 200],
        ['Dozens', 1, 12000],
      ],
    );
    expect(result.display_uom).toBe(true);
    expect(result.nb_columns).toBe(7);
  });

  test('IGST-only lines set has_igst and drop has_gst', () => {
    const igst5 = tax(5, 5, 'igst');
    const igst18 = tax(6, 18, 'igst');
    const result = hsnSummary(
      [
        baseLine({ hsn: '1234', quantity: 2, totalExcluded: 200, taxes: [[igst5, 10]] }),
        baseLine({ hsn: '1234', quantity: 1, totalExcluded: 600, taxes: [[igst5, 30]] }),
        baseLine({ hsn: '1234', quantity: 5, totalExcluded: 1500, taxes: [[igst5, 75]] }),
        baseLine({ hsn: '1234', quantity: 2, totalExcluded: 200, taxes: [[igst18, 36]] }),
        baseLine({ hsn: '1234', quantity: 1, totalExcluded: 600, taxes: [[igst18, 108]] }),
        baseLine({ hsn: '1234', quantity: 5, totalExcluded: 1500, taxes: [[igst18, 270]] }),
      ],
      false,
    );
    expect(result.has_igst).toBe(true);
    expect(result.has_gst).toBe(false);
    expect(result.nb_columns).toBe(6);
    expect(result.items.map((item) => [item.rate, item.tax_amount_igst])).toEqual([
      [5, 115],
      [18, 414],
    ]);
  });

  test('cess adds a column but not the rate', () => {
    const cess = tax(7, 5, 'cess');
    const result = hsnSummary(
      [
        baseLine({
          hsn: '1234',
          quantity: 1,
          totalExcluded: 15.8,
          taxes: [
            [cgst18, 1.42],
            [sgst18, 1.42],
            [cess, 2.38],
          ],
        }),
      ],
      false,
    );
    expect(result.has_cess).toBe(true);
    expect(result.nb_columns).toBe(8);
    expect(result.items[0]!.rate).toBe(18);
    expect(result.items[0]!.tax_amount_cess).toBe(2.38);
  });

  test('lines without HSN are dropped and the untaxed delta is included', () => {
    const noHsn = hsnSummary(
      [baseLine({ hsn: null, quantity: 1, totalExcluded: 100, taxes: [[cgst5, 1]] })],
      false,
    );
    expect(noHsn.items).toEqual([]);
    expect(noHsn.has_gst).toBe(false);
    const withDelta = hsnSummary(
      [baseLine({ hsn: '1234', quantity: 1, totalExcluded: 100, delta: 0.5, taxes: [[cgst5, 1]] })],
      false,
    );
    expect(withDelta.items[0]!.amount_untaxed).toBe(100.5);
  });
});
