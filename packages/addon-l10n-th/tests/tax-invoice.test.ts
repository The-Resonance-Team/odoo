import { describe, expect, test } from 'bun:test';

import {
  getThCashBasisTaxGroupAmounts,
  getThTaxInvoiceBaseLines,
  getThTaxInvoiceLineData,
  getThTaxInvoiceTotals,
} from '../index';
import type { ThInvoiceTaxInput, ThTaxInvoiceSourceLine } from '../index';

const thb = { id: 1, rounding: 0.01, decimalPlaces: 2 };
const company = {
  currency: thb,
  taxCalculationRoundingMethod: 'round_per_line' as const,
};

const vat7 = (
  id: number,
  exigibility: 'on_invoice' | 'on_payment' = 'on_invoice',
): ThInvoiceTaxInput => ({
  id,
  sequence: 1,
  amount: 7,
  amountType: 'percent',
  includeBaseAmount: false,
  taxGroup: {
    id: 10,
    name: 'VAT 7%',
    sequence: 1,
    precedingSubtotal: null,
    posReceiptLabel: null,
  },
  taxExigibility: exigibility,
  isWithholdingTax: false,
  taxLabel: '7%',
});

const wht3 = (id: number): ThInvoiceTaxInput => ({
  id,
  sequence: 1,
  amount: -3,
  amountType: 'percent',
  includeBaseAmount: false,
  taxGroup: {
    id: 20,
    name: 'WHT 3%',
    sequence: 6,
    precedingSubtotal: null,
    posReceiptLabel: null,
  },
  taxExigibility: 'on_invoice',
  isWithholdingTax: true,
  taxLabel: '3%',
});

const line = (
  id: number,
  priceUnit: number,
  taxes: readonly ThInvoiceTaxInput[],
  extra: Partial<ThTaxInvoiceSourceLine> = {},
): ThTaxInvoiceSourceLine => ({
  id,
  priceUnit,
  quantity: 1,
  taxes,
  currency: thb,
  rate: 1,
  ...extra,
});

describe('TH tax invoice amounts', () => {
  test('a 7% VAT line totals 1070 and prints the untaxed line', () => {
    const baseLines = getThTaxInvoiceBaseLines(
      [line(1, 1000, [vat7(101)], { documentTaxMode: 'tax_excluded' })],
      company,
    );
    expect(getThTaxInvoiceTotals(baseLines, 'on_invoice')).toEqual({
      totalAmount: 1070,
      vatAmount: 70,
      taxGroupAmounts: [{ groupName: 'VAT 7%', amount: 70 }],
    });
    expect(getThTaxInvoiceLineData(baseLines, 'on_invoice')).toEqual({
      lines: [
        {
          name: null,
          quantity: 1,
          productUom: null,
          priceUnit: 1000,
          discount: '',
          taxes: '7%',
          totalAmount: 1000,
        },
      ],
      totalTaxIncludedAmount: 1070,
    });
  });

  test('the printed total follows the document tax mode and the ratio', () => {
    const baseLines = getThTaxInvoiceBaseLines(
      [line(1, 1000, [vat7(101)], { documentTaxMode: 'tax_included', discount: 10 })],
      company,
    );
    const data = getThTaxInvoiceLineData(baseLines, 'on_invoice', 0.5);
    expect(data.lines[0]?.priceUnit).toBe(500);
    expect(data.lines[0]?.discount).toBe(10);
    // 900 price with 10% discount, VAT included: the printed total is scaled by
    // the ratio, the included total is not.
    expect(data.lines[0]?.totalAmount).toBe(450);
    expect(data.totalTaxIncludedAmount).toBe(900);
  });

  test('each exigibility only aggregates its own taxes', () => {
    const baseLines = getThTaxInvoiceBaseLines(
      [line(1, 1000, [vat7(101, 'on_invoice')]), line(2, 2000, [vat7(102, 'on_payment')])],
      company,
    );
    // The untaxed total sums every given base line; only the tax amounts are
    // filtered per exigibility (account_move.py:132-146).
    expect(getThTaxInvoiceTotals(baseLines, 'on_invoice')).toMatchObject({
      totalAmount: 3070,
      vatAmount: 70,
    });
    expect(getThTaxInvoiceTotals(baseLines, 'on_payment')).toMatchObject({
      totalAmount: 3140,
      vatAmount: 140,
    });
  });

  test('withholding taxes are excluded from the base lines', () => {
    const baseLines = getThTaxInvoiceBaseLines([line(1, 1000, [vat7(101), wht3(201)])], company);
    expect(baseLines[0]?.taxDetails.taxesData.map((tax) => tax.tax.id)).toEqual([101]);
    expect(baseLines[0]?.taxDetails.totalExcludedCurrency).toBe(1000);
  });

  test('the quantity is converted to the product unit of measure', () => {
    const baseLines = getThTaxInvoiceBaseLines(
      [
        line(1, 100, [vat7(101)], {
          quantity: 24,
          uom: { from: { id: 1n, factor: 1 }, to: { id: 2n, factor: 12 }, digits: 2 },
          uomDisplayName: 'Box',
        }),
      ],
      company,
    );
    expect(baseLines[0]?.quantityInProductUom).toBe(2);
    expect(getThTaxInvoiceLineData(baseLines, 'on_invoice').lines[0]?.productUom).toBe('Box');
  });

  test('cash basis tax lines aggregate per group with absolute amounts', () => {
    expect(
      getThCashBasisTaxGroupAmounts([
        { taxGroup: { id: 10, name: 'VAT 7%' }, amountCurrency: -35 },
        { taxGroup: { id: 10, name: 'VAT 7%' }, amountCurrency: 35 },
        { taxGroup: { id: 20, name: 'WHT 3%' }, amountCurrency: -3 },
      ]),
    ).toEqual({
      taxGroupAmounts: [
        { groupName: 'VAT 7%', amount: 70 },
        { groupName: 'WHT 3%', amount: 3 },
      ],
      taxAmount: 73,
    });
  });
});
