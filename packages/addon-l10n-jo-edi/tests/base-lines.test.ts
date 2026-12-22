import { describe, expect, test } from 'bun:test';

import {
  joBaseLinesEdiIds,
  joFormatFloat,
  joGrossSubtotalAndDiscount,
} from '@odoo/addon-l10n-jo-edi';

const PRECISIONS = { productPrice: 2, discount: 2, productUnit: 2 };

describe('Jordan refund line matching', () => {
  // Odoo test_credit_notes_lines_matching: the invoice has lines 1-4, the
  // refund lines reuse the matching ids and the unmatched one overflows to 5.
  test('first vector from test_credit_notes_lines_matching', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 10, discount: 10 },
        { productId: 'A', priceUnit: 10, quantity: 10, discount: 20 },
        { productId: 'B', priceUnit: 10, quantity: 10, discount: 0 },
        { productId: 'B', priceUnit: 20, quantity: 10, discount: 0 },
      ],
      refundBaseLines: [
        { productId: 'B', priceUnit: 20, quantity: 3, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 10, discount: 10 },
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 20 },
        { productId: 'B', priceUnit: 30, quantity: 10, discount: 0 },
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 4, 2: 1, 3: 2, 4: 5 });
  });

  // Odoo test_credit_notes_lines_matching_2: the line label is not part of
  // the match, and an invoice line is consumed once.
  test('second vector from test_credit_notes_lines_matching_2', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 3, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 2, discount: 0 },
      ],
      refundBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 2, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 2, discount: 0 },
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 3, 2: 1, 3: 2 });
  });

  test('the smallest matching invoice quantity wins', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 5, discount: 0 },
        { productId: 'A', priceUnit: 10, quantity: 3, discount: 0 },
      ],
      refundBaseLines: [{ productId: 'A', priceUnit: 10, quantity: 3, discount: 0 }],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 2 });
  });

  test('a refund quantity larger than the invoice line does not match', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [{ productId: 'A', priceUnit: 10, quantity: 2, discount: 0 }],
      refundBaseLines: [{ productId: 'A', priceUnit: 10, quantity: 3, discount: 0 }],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 2 });
  });

  test('price unit and discount compare at their decimal precision', () => {
    const invoiceBaseLines = [{ productId: 'A', priceUnit: 10.0003, quantity: 5, discount: 0 }];
    expect(
      joBaseLinesEdiIds({
        invoiceBaseLines,
        refundBaseLines: [{ productId: 'A', priceUnit: 10.0004, quantity: 5, discount: 0 }],
        precisions: { productPrice: 2, discount: 2, productUnit: 2 },
      }),
    ).toEqual({ 1: 1 });
    expect(
      joBaseLinesEdiIds({
        invoiceBaseLines,
        refundBaseLines: [{ productId: 'A', priceUnit: 10.0004, quantity: 5, discount: 0 }],
        precisions: { productPrice: 4, discount: 2, productUnit: 2 },
      }),
    ).toEqual({ 1: 2 });
  });

  test('document allowance-charge refund lines are skipped and do not consume ids', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [{ productId: 'A', priceUnit: 10, quantity: 1, discount: 0 }],
      refundBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 0, specialType: 'early_payment' },
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 0 },
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 1 });
  });

  test('a different product overflows after the invoice lines', () => {
    const ediIds = joBaseLinesEdiIds({
      invoiceBaseLines: [
        { productId: 'A', priceUnit: 10, quantity: 1, discount: 0 },
        { productId: 'B', priceUnit: 10, quantity: 1, discount: 0 },
      ],
      refundBaseLines: [{ productId: 'C', priceUnit: 10, quantity: 1, discount: 0 }],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 3 });
  });
});

describe('Jordan gross subtotal and discount', () => {
  test('sales invoice vector (type_3.xml): 10 x 100 at 10% discount', () => {
    expect(
      joGrossSubtotalAndDiscount({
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

  test('special invoice vector (type_5.xml): no discount', () => {
    expect(
      joGrossSubtotalAndDiscount({
        priceUnit: 100,
        quantity: 1,
        discount: 0,
        rawTotalExcludedCurrency: 100,
        totalExcludedCurrency: 100,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 100,
      grossSubtotalCurrency: 100,
      discountAmountCurrency: 0,
    });
  });

  test('a 100% discount falls back to price unit times quantity', () => {
    expect(
      joGrossSubtotalAndDiscount({
        priceUnit: 3,
        quantity: 2,
        discount: 100,
        rawTotalExcludedCurrency: 0,
        totalExcludedCurrency: 0,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 3,
      grossSubtotalCurrency: 6,
      discountAmountCurrency: 6,
    });
  });

  test('a 25% discount divides the raw total back by 0.75', () => {
    expect(
      joGrossSubtotalAndDiscount({
        priceUnit: 10,
        quantity: 3,
        discount: 25,
        rawTotalExcludedCurrency: 22.5,
        totalExcludedCurrency: 22.5,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 10,
      grossSubtotalCurrency: 30,
      discountAmountCurrency: 7.5,
    });
  });

  test('zero quantity has a zero gross unit price', () => {
    expect(
      joGrossSubtotalAndDiscount({
        priceUnit: 10,
        quantity: 0,
        discount: 0,
        rawTotalExcludedCurrency: 0,
        totalExcludedCurrency: 0,
      }),
    ).toEqual({
      grossPriceUnitCurrency: 0,
      grossSubtotalCurrency: 0,
      discountAmountCurrency: 0,
    });
  });

  test('the gross unit price is rounded to 9 decimals before the subtotal', () => {
    const result = joGrossSubtotalAndDiscount({
      priceUnit: 1,
      quantity: 7,
      discount: 0,
      rawTotalExcludedCurrency: 1.0000000001,
      totalExcludedCurrency: 1.0000000001,
    });
    expect(joFormatFloat(result.grossPriceUnitCurrency)).toBe('0.142857143');
    expect(joFormatFloat(result.grossSubtotalCurrency)).toBe('1.000000001');
    expect(joFormatFloat(result.discountAmountCurrency)).toBe('0.000000001');
  });
});
