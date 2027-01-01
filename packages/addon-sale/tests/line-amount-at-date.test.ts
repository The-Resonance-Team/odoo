import { describe, expect, test } from 'bun:test';
import { computeSaleLineAmountAtDate, type SaleLineAmountAtDateInput } from '../index';

describe('pure accrual-date uninvoiced amount through public entry', () => {
  test('subtracts quantities before multiplying instead of distributing the price', () => {
    const amount = computeSaleLineAmountAtDate({
      qtyDeliveredAtDate: 0.1,
      qtyInvoicedAtDate: 1,
      priceUnit: 0.1,
    });
    expect(amount).toBe(-0.09000000000000001);
    expect(amount).not.toBe(0.1 * 0.1 - 1 * 0.1);
  });

  const cases: readonly (readonly [string, number, number, number, number])[] = [
    ['empty positive zeros', 0, 0, 0, 0],
    ['empty negative zeros', -0, -0, -0, -0],
    ['zero quantities with positive price', 0, 0, 12, 0],
    ['zero quantities with negative price', 0, 0, -12, -0],
    ['negative-zero delivered quantity', -0, 0, 12, -0],
    ['negative-zero invoiced quantity', 0, -0, 12, 0],
    ['both negative-zero quantities', -0, -0, 12, 0],
    ['negative-zero difference and negative price', -0, 0, -12, 0],
    ['no invoicing', 4, 0, 12, 48],
    ['partial invoicing', 4, 1, 12, 36],
    ['full invoicing', 4, 4, 12, 0],
    ['full invoicing with negative price', 4, 4, -12, -0],
    ['excess invoicing', 4, 6, 12, -24],
    ['negative invoiced refund quantity', 4, -2, 12, 72],
    ['negative delivered quantity', -4, 0, 12, -48],
    ['negative delivered and invoiced quantities', -4, -1, 12, -36],
    ['negative delivered with positive invoiced', -4, 2, 12, -72],
    ['negative delivered with excess negative invoiced', -4, -6, 12, 24],
    ['negative quantities fully invoiced', -4, -4, -12, -0],
    ['negative price without invoicing', 4, 0, -12, -48],
    ['negative price partially invoiced', 4, 1, -12, -36],
    ['negative price over-invoiced', 4, 6, -12, 24],
    ['fractional delivered quantity', 2.5, 0.75, 4, 7],
    ['fractional invoiced quantity', 4, 0.5, 2.5, 8.75],
    ['unrounded currency-looking amount', 1, 0.5, 0.01, 0.005],
    ['unrounded supplied price', 1, 0, 12.3456789, 12.3456789],
    ['positive zero price and positive difference', 4, 1, 0, 0],
    ['positive zero price and negative difference', 4, 6, 0, -0],
    ['negative zero price and positive difference', 4, 1, -0, -0],
    ['negative zero price and negative difference', 4, 6, -0, 0],
    ['negative zero price at full invoicing', 4, 4, -0, -0],
    ['small finite quantity scale', 1e-200, 0, 1, 1e-200],
    ['large finite quantity scale', 1e200, 0, 1, 1e200],
    ['small finite price scale', 2, 1, 1e-200, 1e-200],
    ['large finite price scale', 2, 1, 1e200, 1e200],
    ['smallest subnormal price', 1, 0, Number.MIN_VALUE, Number.MIN_VALUE],
    ['largest finite price', 1, 0, Number.MAX_VALUE, Number.MAX_VALUE],
    ['positive multiplication underflow', 0.5, 0, Number.MIN_VALUE, 0],
    ['negative multiplication underflow', 0.5, 0, -Number.MIN_VALUE, -0],
    ['positive multiplication overflow', 2, 0, Number.MAX_VALUE, Infinity],
    ['negative multiplication overflow', 2, 0, -Number.MAX_VALUE, -Infinity],
    [
      'subtraction overflow before multiplication',
      Number.MAX_VALUE,
      -Number.MAX_VALUE,
      0.5,
      Infinity,
    ],
    ['subtraction overflow times zero remains NaN', Number.MAX_VALUE, -Number.MAX_VALUE, 0, NaN],
  ];
  for (const [label, qtyDeliveredAtDate, qtyInvoicedAtDate, priceUnit, expected] of cases) {
    test(label, () => {
      const input: SaleLineAmountAtDateInput = { qtyDeliveredAtDate, qtyInvoicedAtDate, priceUnit };
      expect(Object.is(computeSaleLineAmountAtDate(input), expected)).toBe(true);
    });
  }

  for (const qtyInvoicedAtDate of [1, 4]) {
    test(
      'reads each field once in source order with invoiced quantity ' + qtyInvoicedAtDate,
      () => {
        const reads: string[] = [];
        const input: SaleLineAmountAtDateInput = {
          get qtyDeliveredAtDate() {
            reads.push('delivered');
            return 4;
          },
          get qtyInvoicedAtDate() {
            reads.push('invoiced');
            return qtyInvoicedAtDate;
          },
          get priceUnit() {
            reads.push('price');
            return -12;
          },
        };
        expect(
          Object.is(computeSaleLineAmountAtDate(input), qtyInvoicedAtDate === 1 ? -36 : -0),
        ).toBe(true);
        expect(reads).toEqual(['delivered', 'invoiced', 'price']);
      },
    );
  }

  test('a throwing price getter still throws at zero quantity difference', () => {
    const input: SaleLineAmountAtDateInput = {
      qtyDeliveredAtDate: 4,
      qtyInvoicedAtDate: 4,
      get priceUnit(): number {
        throw new Error('price must still be read');
      },
    };
    expect(() => computeSaleLineAmountAtDate(input)).toThrow('price must still be read');
  });

  test('frozen input remains unchanged and repeated calls are exact', () => {
    const input: SaleLineAmountAtDateInput = Object.freeze({
      qtyDeliveredAtDate: 0.1,
      qtyInvoicedAtDate: 1,
      priceUnit: 0.1,
    });
    const before = { ...input };
    for (let iteration = 0; iteration < 5; iteration += 1) {
      expect(computeSaleLineAmountAtDate(input)).toBe(-0.09000000000000001);
    }
    expect(input).toEqual(before);
    expect(Object.isFrozen(input)).toBe(true);
  });
});
