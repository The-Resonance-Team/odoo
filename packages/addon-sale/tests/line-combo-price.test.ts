import { expect, test } from 'bun:test';
import { convert, type RateRow } from '@odoo/pkg-currency';
import {
  computeSaleLineComboItemPrice as compute,
  type SaleComboBasePrice as Base,
  type SaleLineComboItemPriceInput as Input,
} from '../index';

type Equal<L, R> =
  (<V>() => V extends L ? 1 : 2) extends <V>() => V extends R ? 1 : 2 ? true : false;
const baseShape: Equal<
  Base,
  { readonly comboId: bigint; readonly basePrice: number; readonly currencyId: bigint }
> = true;
const inputShape: Equal<
  Input,
  {
    readonly comboProductPrice: number;
    readonly combos: readonly Base[];
    readonly comboId: bigint;
    readonly itemExtraPrice: number;
    readonly noVariantPriceExtra: number;
    readonly itemCurrencyId: bigint;
    readonly currencyId: bigint;
    readonly currencyRounding: number;
    readonly rootCompanyId: bigint;
    readonly currencyRates: readonly RateRow[];
    readonly orderDate: string;
  }
> = true;
const firstId = 9007199254740993n;
function input(bases: readonly number[], patch: Partial<Input> = {}): Input {
  return Object.freeze({
    comboProductPrice: 10.015,
    combos: Object.freeze(
      bases.map((basePrice, i) =>
        Object.freeze({
          comboId: firstId + BigInt(i),
          basePrice,
          currencyId: 1n,
        }),
      ),
    ),
    comboId: firstId,
    itemExtraPrice: 0,
    noVariantPriceExtra: 0,
    itemCurrencyId: 1n,
    currencyId: 1n,
    currencyRounding: 0.01,
    rootCompanyId: 7n,
    currencyRates: Object.freeze([]),
    orderDate: '2026-03-10',
    ...patch,
  });
}
function shares(value: Input): number[] {
  return value.combos.map(({ comboId }) => compute(Object.freeze({ ...value, comboId })));
}

test('required readonly public shapes', () => {
  expect(baseShape).toBe(true);
  expect(inputShape).toBe(true);
});

// Pinned Odoo 67611077d3ee sale_order_line.py:954-1012, Python 3.13.1 sealed oracle.
// Unequal/equal/zero/cancelling/signed bases, both compensated sums and raw residuals.
const allocation: readonly (readonly [readonly number[], readonly number[]])[] = [
  [[1], [10.015]],
  [
    [1, 1],
    [5.01, 5.005000000000001],
  ],
  [
    [1, 2],
    [3.34, 6.675000000000001],
  ],
  [
    [0, 0, 0],
    [3.34, 3.34, 3.335000000000001],
  ],
  [
    [0, 0],
    [5.01, 5.005000000000001],
  ],
  [
    [1, 1, 1],
    [3.34, 3.34, 3.335000000000001],
  ],
  [
    [0, 1, 0],
    [0, 10.02, -0.004999999999999005],
  ],
  [
    [5, -5, 0],
    [3.34, 3.34, 3.335000000000001],
  ],
  [
    [-1, -2, -3],
    [1.67, 3.34, 5.005000000000001],
  ],
  [
    [1, -2, 3],
    [5.01, -10.02, 15.025],
  ],
  [
    [0.01, 0.02, 0.07, 0.1],
    [0.5, 1, 3.51, 5.005000000000001],
  ],
  [
    [10000000000000000, 1, -10000000000000000],
    [100150000000000160, 10.02, -100150000000000160],
  ],
  [
    [10000000000000000, -10000000000000000, 1],
    [100150000000000160, -100150000000000160, 10.015],
  ],
];
for (const [bases, expected] of allocation) {
  test('source allocation, frozen and repeated: ' + bases.join(','), () => {
    const value = input(bases);
    expect(shares(value)).toEqual(expected);
    expect(shares(value)).toEqual(expected);
    expect(value.combos.map((c) => c.basePrice)).toEqual(bases);
  });
}

test('last means source order, not sorted bigint identity', () => {
  const value = input([1, 1, 1]);
  const reversed = Object.freeze({ ...value, combos: Object.freeze([...value.combos].reverse()) });
  expect(shares(reversed)).toEqual([3.34, 3.34, 3.335000000000001]);
  expect(compute(reversed)).toBe(3.335000000000001);
  expect(compute(value)).toBe(3.34);
});

for (const price of [0, -0, -100]) {
  test('zero/signed-zero/negative price and negative extras: ' + price, () => {
    const value = input([1, 2], {
      comboProductPrice: price,
      itemExtraPrice: -1.005,
      noVariantPriceExtra: -1.005,
    });
    expect(compute(value)).toBe(price === 0 ? -2.01 : -35.339999999999996);
  });
}
for (const zero of [0, -0]) {
  test('signed-zero bases and extras become source positive zero', () => {
    expect(
      Object.is(
        compute(
          input([zero, zero], {
            comboProductPrice: zero,
            itemExtraPrice: zero,
            noVariantPriceExtra: zero,
          }),
        ),
        0,
      ),
    ).toBe(true);
  });
}

test('same-currency bases are rounded before proration', () => {
  expect(shares(input([1.005, 2.005, 3.005], { comboProductPrice: -99.99 }))).toEqual([
    -16.75, -33.33, -49.91,
  ]);
});

for (const currencyId of [1n, 2n]) {
  test('combine extras before same/different-currency rounding: ' + currencyId, () => {
    const value = input([1, 2, 4], {
      itemExtraPrice: 0.004,
      noVariantPriceExtra: 0.004,
      itemCurrencyId: currencyId,
    });
    expect(compute(value)).toBe(1.44);
    const separate = convert(0.004, currencyId, 1n, [], 7n, value.orderDate, 0.01) * 2;
    expect(separate).toBe(0);
  });
}

// Rows 3389-3391, 3524-3526, 3659-3661, 3794-3796, 3929-3931, 4064-4066.
// Source currency methods res_currency.py:174-216,225-241,289-296,359-378.
type Rate = readonly [bigint, bigint | null, string, number | null];
const contexts: readonly (readonly [readonly Rate[], readonly number[]])[] = [
  [[], [1.65, 3.35, 5.015000000000001]],
  [
    [
      [1n, null, '2026-01-01', 3],
      [2n, null, '2026-01-01', 7],
    ],
    [0.5, 6.35, 3.165],
  ],
  [
    [
      [1n, 7n, '2026-03-09', 1.1],
      [2n, 7n, '2026-03-09', 3.7],
      [3n, 7n, '2026-03-09', 0.3],
    ],
    [0.3, 6.9, 2.8150000000000004],
  ],
  [
    [
      [2n, null, '2026-03-09', 9],
      [2n, 7n, '2020-01-01', 2.5],
      [2n, 99n, '2026-03-09', 999],
      [1n, 7n, '2026-03-10', 4],
    ],
    [1.25, 6.35, 2.4150000000000005],
  ],
  [
    [
      [2n, 7n, '2026-03-10', 10],
      [2n, 7n, '2026-03-09', 2],
      [3n, null, '2030-01-01', 0.25],
    ],
    [0.45, 6.95, 2.6150000000000007],
  ],
  [
    [
      [2n, 7n, '2026-03-09', null],
      [2n, 7n, '2020-01-01', 3],
      [1n, 7n, '2026-03-09', 0],
    ],
    [0.65, 3.75, 5.615],
  ],
];
for (const [rates, expected] of contexts) {
  test(
    'per-base conversions use root company/date and target nickel rounding: ' + expected[0],
    () => {
      const value = input([1.005, 2.005, 3.005]);
      const converted = Object.freeze({
        ...value,
        combos: Object.freeze(
          value.combos.map((c, i) => Object.freeze({ ...c, currencyId: [2n, 3n, 1n][i] })),
        ),
        currencyRounding: 0.05,
        currencyRates: Object.freeze(
          rates.map(([currency, company, day, rate]) =>
            Object.freeze({ currency, company, day, rate }),
          ),
        ),
        itemCurrencyId: 2n,
        itemExtraPrice: 0.004,
        noVariantPriceExtra: 0.004,
      });
      expect(shares(converted)).toEqual(expected);
      expect(shares(converted)).toEqual(expected);
    },
  );
}
