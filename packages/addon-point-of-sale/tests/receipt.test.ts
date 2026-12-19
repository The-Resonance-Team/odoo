// Odoo 20 source: odoo-old/addons/point_of_sale/receipt/pos_order_receipt.py
// (_get_str_notes :16-30, _order_receipt_preset_datetime :44-54,
// _order_receipt_generate_taxe_data :96-114, _get_total_item_count :205-209,
// order_receipt_generate_data :213-245, _get_preset_customer_info :486-493).
// The timezone cases are those of tests/test_order_receipt.py.
import { describe, expect, test } from 'bun:test';

import type { TaxTotalsSummary } from '@odoo/pkg-tax';

import {
  computeReceiptConditions,
  computeReceiptTaxValues,
  computeTipsConfiguration,
  getCashierName,
  getPresetCustomerInfo,
  getStrNotes,
  getTotalItemCount,
  presetDateTimeKind,
} from '../index';

describe('getStrNotes (_get_str_notes, pos_order_receipt.py:16-30)', () => {
  test('a plain string is itself, a JSON list is joined', () => {
    expect(getStrNotes('hello')).toBe('hello');
    expect(getStrNotes('["a", {"text": "b"}]')).toBe('a, b');
    expect(getStrNotes('[{"text": "a"}, "b"]')).toBe('a, b');
    expect(getStrNotes('{"not": "a list"}')).toBe('{"not": "a list"}');
    expect(getStrNotes('not json')).toBe('not json');
  });

  test('a list value is joined, empty values are empty', () => {
    expect(getStrNotes(['a', { text: 'b' }])).toBe('a, b');
    expect(getStrNotes('')).toBe('');
    expect(getStrNotes(null)).toBe('');
    expect(getStrNotes(undefined)).toBe('');
  });
});

describe('presetDateTimeKind (_order_receipt_preset_datetime, pos_order_receipt.py:44-54)', () => {
  const tz = 'Europe/Brussels';

  test('a pickup on the order day only prints the hour', () => {
    // 08-27 23:30 UTC is already 08-28 01:30 in Brussels, the pickup's own day.
    expect(
      presetDateTimeKind({
        presetTime: '2026-08-28T09:00:00Z',
        dateOrder: '2026-08-27T23:30:00Z',
        tz,
      }),
    ).toBe('time');
  });

  test('a pickup on another day prints the date too', () => {
    expect(
      presetDateTimeKind({
        presetTime: '2026-08-28T16:15:00Z',
        dateOrder: '2026-08-27T11:16:53Z',
        tz,
      }),
    ).toBe('datetime');
  });

  test('no pickup is false; no order date means another day', () => {
    expect(presetDateTimeKind({ presetTime: null, dateOrder: '2026-08-27T11:16:53Z', tz })).toBe(
      false,
    );
    expect(presetDateTimeKind({ presetTime: '2026-08-28T16:15:00Z', dateOrder: null, tz })).toBe(
      'datetime',
    );
  });
});

const summary: TaxTotalsSummary = {
  currencyId: 1,
  currencyPd: 0.01,
  companyCurrencyId: 1,
  companyCurrencyPd: 0.01,
  hasTaxGroups: true,
  sameTaxBase: false,
  subtotals: [
    {
      name: 'Untaxed Amount',
      baseAmountCurrency: 100,
      baseAmount: 100,
      taxAmountCurrency: 10,
      taxAmount: 10,
      taxGroups: [
        {
          id: 1,
          groupName: 'Tax 10%',
          groupLabel: null,
          involvedTaxIds: [1],
          taxAmountCurrency: 10,
          taxAmount: 10,
          baseAmountCurrency: 100,
          baseAmount: 100,
          displayBaseAmountCurrency: 100,
          displayBaseAmount: 100,
        },
      ],
    },
  ],
  baseAmountCurrency: 100,
  baseAmount: 100,
  taxAmountCurrency: 10,
  taxAmount: 10,
  totalAmountCurrency: 110,
  totalAmount: 110,
  cashRoundingBaseAmountCurrency: 0.2,
};

describe('computeReceiptTaxValues (_order_receipt_generate_taxe_data, pos_order_receipt.py:96-114)', () => {
  const formatCurrency = (amount: number) => amount.toFixed(2);

  test('the signed receipt values and the tax groups', () => {
    expect(
      computeReceiptTaxValues({ taxTotals: summary, sign: 1, discountAmount: 5, formatCurrency }),
    ).toEqual({
      sameTaxBase: false,
      discountAmount: '-5.00',
      roundingAmount: '0.20',
      taxAmount: '10.00',
      totalAmount: '110.00',
      subtotalAmount: '100.00',
      taxes: [{ name: 'Tax 10%', amount: '10.00', amountBase: '100.00' }],
    });
  });

  test('a refund negates the values; no discount and no rounding are false', () => {
    const values = computeReceiptTaxValues({
      taxTotals: { ...summary, cashRoundingBaseAmountCurrency: 0 },
      sign: -1,
      discountAmount: 0,
      formatCurrency,
    });
    expect(values.discountAmount).toBe(false);
    expect(values.roundingAmount).toBe(false);
    expect(values.taxAmount).toBe('-10.00');
    expect(values.totalAmount).toBe('-110.00');
    expect(values.subtotalAmount).toBe('-100.00');
  });

  test('without subtotals there are no tax groups', () => {
    expect(
      computeReceiptTaxValues({
        taxTotals: { ...summary, subtotals: [] },
        sign: 1,
        discountAmount: 0,
        formatCurrency,
      }).taxes,
    ).toEqual([]);
  });
});

describe('getTotalItemCount (_get_total_item_count, pos_order_receipt.py:205-209)', () => {
  test('the Odoo test_total_item_count case: groupable units count their qty, weighted ones one, combo parents none', () => {
    // tests/test_order_receipt.py: simple qty 2, weighted qty 2.5, combo parent
    // qty 1, and the two combo children qty 1 each.
    expect(
      getTotalItemCount([
        { qty: 2, uomIsPosGroupable: true, hasComboLines: false },
        { qty: 2.5, uomIsPosGroupable: false, hasComboLines: false },
        { qty: 1, uomIsPosGroupable: true, hasComboLines: true },
        { qty: 1, uomIsPosGroupable: true, hasComboLines: false },
        { qty: 1, uomIsPosGroupable: true, hasComboLines: false },
      ]),
    ).toBe(5);
  });
});

describe('receipt conditions and tips (pos_order_receipt.py:213-245)', () => {
  const base = {
    basicReceipt: false,
    companyCountryId: 1,
    europeCountryIds: [1, 2],
    orderState: 'paid',
    ticketPortalUrlDisplayMode: 'qr_code_and_url' as const,
    useTicketQrCode: true,
    modulePosRestaurant: true,
  };

  test('the QR code needs a portal mode and a non-draft order', () => {
    expect(computeReceiptConditions(base)).toEqual({
      basicReceipt: false,
      displayVat: true,
      displayQrCode: true,
      displayUrl: true,
      useSelfInvoicing: true,
      modulePosRestaurant: true,
    });
    expect(
      computeReceiptConditions({ ...base, ticketPortalUrlDisplayMode: 'url' }).displayQrCode,
    ).toBe(false);
    expect(
      computeReceiptConditions({ ...base, ticketPortalUrlDisplayMode: 'qr_code' }).displayUrl,
    ).toBe(false);
    expect(computeReceiptConditions({ ...base, orderState: 'draft' }).displayQrCode).toBe(false);
    expect(computeReceiptConditions({ ...base, companyCountryId: 3 }).displayVat).toBe(false);
    expect(computeReceiptConditions({ ...base, companyCountryId: null }).displayVat).toBe(false);
  });

  test('tips are offered only after payment on a positive total', () => {
    const formatCurrency = (amount: number) => amount.toFixed(2);
    expect(
      computeTipsConfiguration({
        setTipAfterPayment: false,
        amountTotal: 100,
        tipPercentages: [15],
        formatCurrency,
      }),
    ).toEqual({ percentages: false, configuration: false });
    expect(
      computeTipsConfiguration({
        setTipAfterPayment: true,
        amountTotal: 0,
        tipPercentages: [15],
        formatCurrency,
      }),
    ).toEqual({ percentages: false, configuration: false });
    expect(
      computeTipsConfiguration({
        setTipAfterPayment: true,
        amountTotal: 100,
        tipPercentages: [15, 20],
        formatCurrency,
      }),
    ).toEqual({
      percentages: [15, 20],
      configuration: [
        ['15%', '15.00'],
        ['20%', '20.00'],
      ],
    });
  });

  test('the cashier name is its first word', () => {
    expect(getCashierName('John Doe')).toBe('John');
    expect(getCashierName(null)).toBe('');
  });

  test('the preset customer info is false when empty', () => {
    expect(getPresetCustomerInfo({})).toBe(false);
    expect(getPresetCustomerInfo({ email: 'a@b.c' })).toEqual({
      email: 'a@b.c',
      phone: false,
      address: false,
    });
    expect(
      getPresetCustomerInfo({ email: 'a@b.c', mobile: '+1', contactAddressInline: 'Street' }),
    ).toEqual({ email: 'a@b.c', phone: '+1', address: 'Street' });
  });
});
