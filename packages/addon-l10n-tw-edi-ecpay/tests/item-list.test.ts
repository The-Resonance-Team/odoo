import { describe, expect, test } from 'bun:test';

import {
  allowanceBaseLineRate,
  prepareItemList,
  type EcpayItemLine,
} from '@odoo/addon-l10n-tw-edi-ecpay';

const product: EcpayItemLine = {
  label: 'product_a',
  quantity: 1,
  uomName: 'Units',
  taxes: [{ taxType: '1', priceInclude: false }],
  rawTotalExcluded: 1000,
  rawTotalIncluded: 1050,
  firstTaxAmount: 50,
};

const downpayment: EcpayItemLine = {
  label: 'Downpayment',
  quantity: -1,
  uomName: false,
  taxes: [{ taxType: '1', priceInclude: false }],
  rawTotalExcluded: -10,
  rawTotalIncluded: -10.5,
  firstTaxAmount: -0.5,
};

describe('prepareItemList B2C', () => {
  // test_08 exact Items, for an invoice whose total is 1039.5.
  test('test_08 vector: product line and negative down payment', () => {
    const result = prepareItemList({
      isB2b: false,
      isAllowance: false,
      lines: [product, downpayment],
      amountUntaxedSigned: 990,
      amountTotalSigned: 1039.5,
      currencyRounding: 0.01,
    });
    expect(result.itemsKey).toBe('Items');
    expect(result.items).toEqual([
      {
        ItemSeq: 1,
        ItemName: 'product_a',
        ItemCount: 1,
        ItemWord: 'Units',
        ItemPrice: 1000,
        ItemTaxType: '1',
        ItemAmount: 1000,
        ItemRemark: '商品單位: Units',
      },
      {
        ItemSeq: 2,
        ItemName: 'Downpayment',
        ItemCount: 1,
        ItemWord: false,
        ItemPrice: -10,
        ItemTaxType: '1',
        ItemAmount: -10,
        ItemRemark: '',
      },
    ]);
    expect(result.salesAmount).toBe(1039.5);
  });

  test('the sale amount is adjusted on the last item to match the invoice', () => {
    const result = prepareItemList({
      isB2b: false,
      isAllowance: false,
      lines: [product],
      amountUntaxedSigned: 1000,
      amountTotalSigned: 1000,
      currencyRounding: 0.01,
    });
    // saleAmount accumulates the tax-included 1050 while the item amount is
    // the excluded 1000; the 50 difference is subtracted from the last item.
    expect(result.items[0]).toMatchObject({ ItemPrice: 950, ItemAmount: 950 });
    expect(result.salesAmount).toBe(1000);
  });

  test('price-included lines use the included amount', () => {
    const result = prepareItemList({
      isB2b: false,
      isAllowance: false,
      lines: [{ ...product, taxes: [{ taxType: '1', priceInclude: true }] }],
      amountUntaxedSigned: 1000,
      amountTotalSigned: 1050,
      currencyRounding: 0.01,
    });
    expect(result.items[0]).toMatchObject({ ItemPrice: 1050, ItemAmount: 1050 });
    expect(result.salesAmount).toBe(1050);
  });
});

describe('prepareItemList B2B', () => {
  test('B2B reports excluded amounts and per-line tax, including negative lines', () => {
    const result = prepareItemList({
      isB2b: true,
      isAllowance: false,
      lines: [product, downpayment],
      amountUntaxedSigned: 990,
      amountTotalSigned: 1039.5,
      currencyRounding: 0.01,
    });
    expect(result.items[0]).toMatchObject({ ItemPrice: 1000, ItemAmount: 1000, ItemTax: 50 });
    expect(result.items[1]).toMatchObject({ ItemPrice: -10, ItemAmount: -10, ItemTax: -0.5 });
    expect(result.salesAmount).toBe(990);
    expect(result.taxAmount).toBe(49.5);
  });

  // test_08b invariant: TaxAmount is the invoice tax and the ItemTax sum.
  test('test_08b invariant: TaxAmount is the sum of the per-line taxes', () => {
    const result = prepareItemList({
      isB2b: true,
      isAllowance: false,
      lines: [
        { ...product, firstTaxAmount: 50 },
        { ...downpayment, firstTaxAmount: -17 },
        { ...downpayment, label: 'Downpayment 2', firstTaxAmount: -12 },
      ],
      amountUntaxedSigned: 980,
      amountTotalSigned: 1001,
      currencyRounding: 0.01,
    });
    expect(result.taxAmount).toBe(21);
    expect(result.items.reduce((sum, item) => sum + (item.ItemTax ?? 0), 0)).toBe(21);
  });

  test('special-rate tax reports included amounts and a zero TaxAmount', () => {
    const result = prepareItemList({
      isB2b: true,
      isAllowance: false,
      lines: [
        { ...product, taxes: [{ taxType: '4', specialTaxType: '2' }], rawTotalIncluded: 105 },
      ],
      amountUntaxedSigned: 100,
      amountTotalSigned: 105,
      currencyRounding: 0.01,
    });
    expect(result.items[0]).toMatchObject({ ItemPrice: 105, ItemAmount: 105 });
    expect(result.taxAmount).toBe(0);
  });
});

describe('prepareItemList allowance', () => {
  const originalDate = new Date(Date.UTC(2025, 0, 6, 15, 0, 0));

  test('B2B allowance writes Details with the original invoice reference', () => {
    const result = prepareItemList({
      isB2b: true,
      isAllowance: true,
      lines: [
        {
          ...product,
          itemSequence: 1,
          rawTotalExcluded: 100,
          rawTotalIncluded: 105,
          firstTaxAmount: 5,
        },
      ],
      amountUntaxedSigned: 100,
      amountTotalSigned: 105,
      currencyRounding: 0.01,
      originalInvoiceNumber: 'AB11100099',
      originalInvoiceDate: originalDate,
    });
    expect(result.itemsKey).toBe('Details');
    expect(result.items).toEqual([
      {
        OriginalInvoiceNumber: 'AB11100099',
        // test_14: 2025-01-06 15:00 UTC is still 2025-01-06 in Taipei.
        OriginalInvoiceDate: '2025-01-06',
        OriginalSequenceNumber: 1,
        ItemName: 'product_a',
        ItemCount: 1,
        ItemPrice: 100,
        ItemAmount: 100,
      },
    ]);
    expect(result.totalAmount).toBe(100);
    expect(result.taxAmount).toBe(5);
  });

  test('B2C allowance writes AllowanceAmount and applies the exchange difference', () => {
    const result = prepareItemList({
      isB2b: false,
      isAllowance: true,
      lines: [{ ...product, rawTotalExcluded: 100, rawTotalIncluded: 105, firstTaxAmount: 5 }],
      amountUntaxedSigned: 100,
      amountTotalSigned: 105,
      currencyRounding: 0.01,
      allowance: {
        reconciledPartials: [
          { amount: 10, isExchange: true },
          { amount: 4, isExchange: true, isCaba: true },
          { amount: 7 },
        ],
        reversedEntryInvoiceCurrencyRate: 1,
        invoiceCurrencyRate: 1,
      },
    });
    expect(result.itemsKey).toBe('Items');
    expect(result.items[0]).toMatchObject({ ItemPrice: 115, ItemAmount: 115 });
    expect(result.allowanceAmount).toBe(115);
  });

  test('B2B exchange difference is taxed and sign-flipped when the reversed rate is higher', () => {
    const result = prepareItemList({
      isB2b: true,
      isAllowance: true,
      lines: [
        {
          ...product,
          itemSequence: 1,
          rawTotalExcluded: 100,
          rawTotalIncluded: 105,
          firstTaxAmount: 5,
        },
      ],
      amountUntaxedSigned: 100,
      amountTotalSigned: 105,
      currencyRounding: 0.01,
      originalInvoiceNumber: 'AB11100099',
      originalInvoiceDate: originalDate,
      allowance: {
        reconciledPartials: [{ amount: 10, isExchange: true }],
        reversedEntryInvoiceCurrencyRate: 2,
        invoiceCurrencyRate: 1,
      },
    });
    // 10 * 100/105 = 9.5238 -> 9.52, negated by the rate comparison.
    expect(result.items[0]).toMatchObject({ ItemPrice: 90.48, ItemAmount: 90.48 });
    expect(result.totalAmount).toBe(90.48);
  });

  test('a B2B allowance without the original invoice data throws like Odoo', () => {
    expect(() =>
      prepareItemList({
        isB2b: true,
        isAllowance: true,
        lines: [product],
        amountUntaxedSigned: 1000,
        amountTotalSigned: 1050,
        currencyRounding: 0.01,
      }),
    ).toThrow();
  });
});

describe('allowanceBaseLineRate', () => {
  test('replaces the rate only on an allowance in the same currency', () => {
    expect(
      allowanceBaseLineRate({
        isAllowance: true,
        reversedEntryCurrencyId: 7,
        invoiceCurrencyId: 7,
        reversedEntryInvoiceCurrencyRate: 1.25,
      }),
    ).toBe(1.25);
    expect(
      allowanceBaseLineRate({
        isAllowance: true,
        reversedEntryCurrencyId: 7,
        invoiceCurrencyId: 8,
        reversedEntryInvoiceCurrencyRate: 1.25,
      }),
    ).toBeUndefined();
    expect(
      allowanceBaseLineRate({
        isAllowance: false,
        reversedEntryCurrencyId: 7,
        invoiceCurrencyId: 7,
        reversedEntryInvoiceCurrencyRate: 1.25,
      }),
    ).toBeUndefined();
  });
});
