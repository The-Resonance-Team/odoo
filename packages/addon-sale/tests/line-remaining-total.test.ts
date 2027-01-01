import { describe, expect, test } from 'bun:test';
import { computeSaleLineAmountToInvoice, type SaleLineAmountToInvoiceInput } from '../index';

describe('pure tax-inclusive uninvoiced balance through public entry', () => {
  test('preserves source operation order instead of subtracting an invoiced amount', () => {
    const amount = computeSaleLineAmountToInvoice({
      productUomQty: 3,
      qtyInvoicedPosted: 1,
      priceTotal: 1,
    });
    expect(amount).toBe(0.6666666666666666);
    expect(amount).not.toBe(1 - 1 / 3);
  });

  const cases: readonly (readonly [string, number, number, number, number])[] = [
    ['empty zero values', 0, 0, 0, 0],
    ['zero ordered quantity ignores nonzero balance inputs', 0, 2, 100, 0],
    ['negative-zero ordered quantity', -0, -2, -100, 0],
    ['no invoicing', 4, 0, 120, 120],
    ['partial invoicing', 4, 1, 120, 90],
    ['full invoicing', 4, 4, 120, 0],
    ['excess invoicing', 4, 6, 120, -60],
    ['fractional ordered quantity', 2.5, 0.75, 10, 7],
    ['fractional posted quantity', 4, 0.5, 10, 8.75],
    ['negative posted refund quantity', 4, -2, 120, 180],
    ['negative-zero posted quantity', 4, -0, 120, 120],
    ['negative ordered quantity without invoicing', -4, 0, 120, 120],
    ['negative ordered and posted quantities', -4, -1, 120, 90],
    ['negative ordered quantity with positive posted', -4, 2, 120, 180],
    ['negative ordered quantity over-invoiced', -4, -6, 120, -60],
    ['negative total without invoicing', 4, 0, -120, -120],
    ['negative total partially invoiced', 4, 1, -120, -90],
    ['negative total over-invoiced', 4, 6, -120, 60],
    ['negative ordered quantity and total', -4, -1, -120, -90],
    ['zero total with positive remaining quantity', 4, 1, 0, 0],
    ['zero total with negative remaining quantity', 4, 6, 0, -0],
    ['negative-zero total with positive remaining quantity', 4, 1, -0, -0],
    ['negative-zero total with negative remaining quantity', 4, 6, -0, 0],
    ['negative unit total at full invoicing', 4, 4, -120, -0],
    ['negative ordered quantity fully invoiced', -4, -4, 120, -0],
    ['negative-zero total at full invoicing', 4, 4, -0, -0],
    ['zero total with negative ordered quantity', -4, -1, 0, 0],
    ['negative-zero total with negative ordered quantity', -4, -1, -0, -0],
    ['unrounded currency-looking fraction', 2, 1, 0.01, 0.005],
    ['unrounded fractional currency-looking total', 1, 0, 12.3456789, 12.3456789],
    ['small finite quantity scale', 1e-200, 0, 1e-200, 1e-200],
    ['large finite quantity scale', 1e200, 0, 1e200, 1e200],
    ['small finite unit total', 2, 1, 1e-200, 5e-201],
    ['large finite unit total', 2, 1, 1e200, 5e199],
    ['smallest subnormal supplied total', 1, 0, Number.MIN_VALUE, Number.MIN_VALUE],
    ['largest finite supplied total', 1, 0, Number.MAX_VALUE, Number.MAX_VALUE],
    ['division underflows before multiplication', 2, 0, Number.MIN_VALUE, 0],
    ['division overflows without a finite-result guard', 0.5, 0, Number.MAX_VALUE, Infinity],
  ];
  for (const [label, productUomQty, qtyInvoicedPosted, priceTotal, expected] of cases) {
    test(label, () => {
      const input: SaleLineAmountToInvoiceInput = { productUomQty, qtyInvoicedPosted, priceTotal };
      expect(Object.is(computeSaleLineAmountToInvoice(input), expected)).toBe(true);
    });
  }

  for (const productUomQty of [0, -0]) {
    test('zero branch is lazy for signed zero ' + Object.is(productUomQty, -0), () => {
      const input: SaleLineAmountToInvoiceInput = {
        productUomQty,
        get qtyInvoicedPosted(): number {
          throw new Error('zero ordered quantity must not read posted quantity');
        },
        get priceTotal(): number {
          throw new Error('zero ordered quantity must not read total');
        },
      };
      expect(Object.is(computeSaleLineAmountToInvoice(input), 0)).toBe(true);
    });
  }

  test('frozen input remains unchanged and repeated calls are exact', () => {
    const input: SaleLineAmountToInvoiceInput = Object.freeze({
      productUomQty: 3,
      qtyInvoicedPosted: 1,
      priceTotal: 1,
    });
    const before = { ...input };
    for (let iteration = 0; iteration < 5; iteration += 1) {
      expect(computeSaleLineAmountToInvoice(input)).toBe(0.6666666666666666);
    }
    expect(input).toEqual(before);
    expect(Object.isFrozen(input)).toBe(true);
  });
});
