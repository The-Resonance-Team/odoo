import { describe, expect, test } from 'bun:test';

import {
  buildReceiptHsnData,
  hsnSummaryColumns,
  receiptTitle,
  showHsnSummary,
  showLineHsn,
  type HsnBaseLineInput,
  type HsnSummary,
  type HsnTaxInput,
} from '@odoo/addon-l10n-in-pos';
import type { CompanyInput, GroupTaxInput } from '@odoo/pkg-tax';

/** Expected values from l10n_in_pos/receipt/pos_order_receipt.xml and .py. */
const INR = { id: 1, rounding: 0.01, decimalPlaces: 2 };
const company: CompanyInput = { currency: INR, taxCalculationRoundingMethod: 'round_per_line' };
const gst18Tax = (
  id: number,
  amount: number,
  gstType: HsnTaxInput['l10nInGstTaxType'],
): HsnTaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  includeBaseAmount: true,
  isBaseAffected: false,
  l10nInGstTaxType: gstType,
});
const gst18: GroupTaxInput = {
  id: 20,
  sequence: 1,
  amountType: 'group',
  children: [gst18Tax(21, 9, 'cgst'), gst18Tax(22, 9, 'sgst')],
};

describe('receiptTitle (pos_order_receipt.xml:31-43)', () => {
  test('India, not invoiced: INVOICE or R-INVOICE', () => {
    expect(receiptTitle({ codeIn: true, isRefund: false, toInvoice: false })).toBe('INVOICE');
    expect(receiptTitle({ codeIn: true, isRefund: true, toInvoice: false })).toBe('R-INVOICE');
  });

  test('India, invoiced: Tax Invoice or Tax R-Invoice', () => {
    expect(receiptTitle({ codeIn: true, isRefund: false, toInvoice: true })).toBe('Tax Invoice');
    expect(receiptTitle({ codeIn: true, isRefund: true, toInvoice: true })).toBe('Tax R-Invoice');
  });

  test('outside India the base title is kept', () => {
    expect(receiptTitle({ codeIn: false, isRefund: false, toInvoice: false })).toBeNull();
    expect(receiptTitle({ codeIn: false, isRefund: true, toInvoice: true })).toBeNull();
  });
});

describe('receipt layout decisions (pos_order_receipt.xml:6-25, 44-49)', () => {
  const summary = (flags: Partial<HsnSummary>): HsnSummary => ({
    has_igst: false,
    has_gst: true,
    has_cess: false,
    nb_columns: 7,
    display_uom: false,
    items: [],
    ...flags,
  });

  test('the HSN table needs India and a GST column', () => {
    expect(showHsnSummary(true, summary({}))).toBe(true);
    expect(showHsnSummary(false, summary({}))).toBe(false);
    expect(showHsnSummary(true, summary({ has_gst: false }))).toBe(false);
  });

  test('IGST and CESS columns follow the summary flags', () => {
    expect(hsnSummaryColumns(summary({}))).toEqual({ igst: false, cess: false });
    expect(hsnSummaryColumns(summary({ has_igst: true, has_cess: true }))).toEqual({
      igst: true,
      cess: true,
    });
  });

  test('a line HSN is printed only in India and when set', () => {
    expect(showLineHsn(true, '1111')).toBe(true);
    expect(showLineHsn(true, null)).toBe(false);
    expect(showLineHsn(false, '1111')).toBe(false);
  });
});

describe('buildReceiptHsnData (pos_order_receipt.py:9-30)', () => {
  const baseLine: HsnBaseLineInput = {
    id: 0,
    priceUnit: 100,
    quantity: 1,
    taxes: [gst18],
    currency: INR,
    rate: 1.0,
    l10nInHsnCode: '1111',
    productUomName: 'Units',
  };

  test('outside India nothing is added', () => {
    expect(
      buildReceiptHsnData({
        countryCode: 'VN',
        baseLines: [baseLine],
        company,
        formatCurrency: (amount) => amount.toFixed(2),
      }),
    ).toBeNull();
  });

  test('India: the summary is added and every tax amount is formatted', () => {
    const formatted: number[] = [];
    const data = buildReceiptHsnData({
      countryCode: 'IN',
      baseLines: [baseLine],
      company,
      formatCurrency: (amount) => {
        formatted.push(amount);
        return amount.toFixed(2);
      },
    });
    expect(data).not.toBeNull();
    expect(data?.conditions).toEqual({ code_in: true });
    const summary = data?.extra_data.l10n_in_hsn_summary;
    expect(summary?.has_gst).toBe(true);
    expect(summary?.nb_columns).toBe(7);
    expect(summary?.items).toEqual([
      {
        l10n_in_hsn_code: '1111',
        uom_name: 'Units',
        rate: 18,
        quantity: 1,
        amount_untaxed: 100,
        tax_amount_igst: '0.00',
        tax_amount_cgst: '9.00',
        tax_amount_sgst: '9.00',
        tax_amount_cess: '0.00',
      },
    ]);
    expect(formatted).toEqual([0, 9, 9, 0]);
  });
});
