import { expect, test } from 'bun:test';
import {
  computeSaleLineReducedTaxExcl as excluded,
  computeSaleLineReducedTaxIncl as included,
  type SaleLineReducedTaxExclInput as Excl,
  type SaleLineReducedTaxInclInput as Incl,
} from '../index';

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends <Value>() => Value extends Right ? 1 : 2
    ? true
    : false;
const exclShape: Equal<Excl, { readonly productUomQty: number; readonly priceSubtotal: number }> =
  true;
const inclShape: Equal<Incl, { readonly productUomQty: number; readonly priceTotal: number }> =
  true;
const methods = [
  { name: 'excluded', total: 'priceSubtotal', other: 'priceTotal', run: excluded },
  { name: 'included', total: 'priceTotal', other: 'priceSubtotal', run: included },
] as const;
function forbidden(): never {
  throw new Error('unused property');
}

test('independent public readonly numeric shapes', () => {
  expect(exclShape).toBe(true);
  expect(inclShape).toBe(true);
  const excl: Excl = Object.freeze({ productUomQty: 2, priceSubtotal: 3 });
  const incl: Incl = Object.freeze({ productUomQty: 2, priceTotal: 5 });
  expect(excluded(excl)).toBe(1.5);
  expect(included(incl)).toBe(2.5);
});

for (const method of methods) {
  for (const quantity of [0, -0]) {
    test(method.name + ' lazy positive zero quantity ' + String(quantity), () => {
      let reads = 0;
      const input = Object.freeze({
        get productUomQty() {
          if (++reads > 1) return forbidden();
          return quantity;
        },
        get priceSubtotal(): number {
          return forbidden();
        },
        get priceTotal(): number {
          return forbidden();
        },
      });
      expect(Object.is(method.run(input), 0)).toBe(true);
      expect(reads).toBe(1);
    });
  }

  test(method.name + ' guard then own total then second quantity divisor', () => {
    const reads: string[] = [];
    let quantities = 0;
    const input = Object.freeze({
      get productUomQty() {
        reads.push('quantity');
        return ++quantities === 1 ? 2 : 4;
      },
      get priceSubtotal() {
        if (method.total !== 'priceSubtotal') return forbidden();
        reads.push('priceSubtotal');
        return 12;
      },
      get priceTotal() {
        if (method.total !== 'priceTotal') return forbidden();
        reads.push('priceTotal');
        return 12;
      },
    });
    expect(method.run(input)).toBe(3);
    expect(reads).toEqual(['quantity', method.total, 'quantity']);
    expect(quantities).toBe(2);
  });

  const cases: readonly (readonly [number, number, number])[] = [
    [2, 10, 5],
    [-2, 10, -5],
    [2, -10, -5],
    [-2, -10, 5],
    [0.5, 1.25, 2.5],
    [-0.5, 1.25, -2.5],
    [2.5, -1.25, -0.5],
    [3, 100, 33.333333333333336],
    [7, 10.01, 1.43],
    [0.1, 0.3, 2.9999999999999996],
    [-0.1, 0.3, -2.9999999999999996],
    [0.1, -0.3, -2.9999999999999996],
    [-0.1, -0.3, 2.9999999999999996],
    [2, 0, 0],
    [-2, 0, -0],
    [2, -0, -0],
    [-2, -0, 0],
    [2, Number.MIN_VALUE, 0],
    [-2, Number.MIN_VALUE, -0],
    [2, -Number.MIN_VALUE, -0],
    [-2, -Number.MIN_VALUE, 0],
    [0.5, Number.MAX_VALUE, Infinity],
    [-0.5, Number.MAX_VALUE, -Infinity],
    [0.5, -Number.MAX_VALUE, -Infinity],
    [-0.5, -Number.MAX_VALUE, Infinity],
    [Number.MIN_VALUE, Number.MIN_VALUE, 1],
    [Number.MAX_VALUE, Number.MAX_VALUE, 1],
    [1e100, 1e200, 1e100],
    [1e-100, 1e-200, 1e-100],
  ];
  for (const [quantity, total, expected] of cases) {
    test(method.name + ' exact division ' + quantity + ' / total ' + total, () => {
      const input = Object.freeze({
        productUomQty: quantity,
        get priceSubtotal() {
          return method.total === 'priceSubtotal' ? total : forbidden();
        },
        get priceTotal() {
          return method.total === 'priceTotal' ? total : forbidden();
        },
      });
      expect(Object.is(method.run(input), expected)).toBe(true);
      expect(Object.is(method.run(input), expected)).toBe(true);
    });
  }

  test(method.name + ' direct division differs from reciprocal multiplication', () => {
    const input = Object.freeze({ productUomQty: 0.1, priceSubtotal: 0.3, priceTotal: 0.3 });
    expect(method.run(input)).toBe(2.9999999999999996);
    expect(0.3 * (1 / 0.1)).toBe(3);
  });

  test(method.name + ' no unrelated gates or nested mutation', () => {
    const nested = Object.freeze({ values: Object.freeze([1, 2]) });
    const input = Object.freeze({
      productUomQty: -2,
      priceSubtotal: 7,
      priceTotal: 7,
      nested,
      get state() {
        return forbidden();
      },
      get invoicePolicy() {
        return forbidden();
      },
      get product() {
        return forbidden();
      },
      get displayType() {
        return forbidden();
      },
      get isDownpayment() {
        return forbidden();
      },
      get invoiceStatus() {
        return forbidden();
      },
      get moveType() {
        return forbidden();
      },
      get date() {
        return forbidden();
      },
      get discount() {
        return forbidden();
      },
      get priceUnit() {
        return forbidden();
      },
      get taxes() {
        return forbidden();
      },
      get currency() {
        return forbidden();
      },
    });
    expect(method.run(input)).toBe(-3.5);
    expect(method.run(input)).toBe(-3.5);
    expect(input.nested).toBe(nested);
    expect(nested.values).toEqual([1, 2]);
  });
}
